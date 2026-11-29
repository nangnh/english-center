import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { mockSpeech } from "./helpers";

// T-8 (REQ-10): các câu có tranh phải vừa khung nhìn MacBook 13" (không cuộn trang),
// ở cả bốn trạng thái: chưa làm, đã nộp đúng, mời "Thử lại" (sai lần 1), giải thích (sai lần 2).
// Mỗi câu được nạp bằng một lượt vòng tạm chứa đúng 1 câu (seed localStorage),
// vì phần lớn câu G1 chưa nằm trong rounds.json.

interface Q {
  id: string;
  kind: string;
  options?: { id: string; textEn?: string }[];
  correctOptionId?: string;
  acceptedAnswers?: string[];
  topic: string;
  promptImage?: { asset: string; alt: string };
}

const QUESTIONS: Q[] = JSON.parse(
  readFileSync(join(process.cwd(), "src/data/questions.json"), "utf8")
);
// TD-08: câu G1 = câu có tranh của chủ đề family/numbers (lấy từ dữ liệu, không viết cứng id).
const G1_TOPICS = new Set(["family", "numbers"]);
const WITH_IMAGE = QUESTIONS.filter(
  (q) => q.promptImage && (q.kind === "choice" || q.kind === "fill")
);
const G1 = WITH_IMAGE.filter((q) => G1_TOPICS.has(q.topic));
const OLD = WITH_IMAGE.filter((q) => !G1_TOPICS.has(q.topic));

const STORAGE_KEY = "english-garden:progress:v1";
const TOL = 1; // dung sai 1px
const MIN_IMAGE_H = 120;

const VIEWPORTS = [
  { width: 1440, height: 760 },
  { width: 1512, height: 850 },
];

async function seed(page: Page, qid: string) {
  await page.evaluate(
    ([key, id]) => {
      const now = Date.now();
      const attemptId = `e2e-${id}`;
      const progress = {
        schemaVersion: 1,
        unlockedRoundIds: ["round-1"],
        bestByRound: {},
        attempts: [
          {
            id: attemptId,
            mode: "round",
            roundId: "round-1",
            questionIds: [id],
            answersById: {},
            evaluationsById: {},
            currentIndex: 0,
            startedAtMs: now,
            deadlineMs: now + 30 * 60 * 1000,
            status: "playing",
            audioFallbackIds: [],
          },
        ],
        activeAttemptId: attemptId,
      };
      localStorage.setItem(key, JSON.stringify(progress));
    },
    [STORAGE_KEY, qid]
  );
}

async function open(page: Page, qid: string) {
  await seed(page, qid);
  await page.goto("/play/?round=round-1");
  await expect(page.getByRole("button", { name: "Kiểm tra" })).toBeVisible();
}

// Chọn/điền đáp án. correct=true: đáp án đúng; false: đáp án sai.
async function respond(page: Page, q: Q, correct: boolean) {
  if (q.kind === "fill") {
    await page
      .getByLabel(/Ô nhập từ tiếng Anh/)
      .fill(correct ? q.acceptedAnswers![0] : "zzz");
    return;
  }
  const want = correct
    ? q.options!.find((o) => o.id === q.correctOptionId)!
    : q.options!.find((o) => o.id !== q.correctOptionId)!;
  const buttons = page.locator('ul[role="list"] button');
  const idx = await buttons.evaluateAll((els, text) => {
    return els.findIndex((el) => {
      let t = "";
      el.childNodes.forEach((n) => {
        if (n.nodeType === Node.TEXT_NODE) t += n.textContent ?? "";
      });
      return t.trim() === text;
    });
  }, want.textEn!);
  expect(idx, `không tìm thấy đáp án "${want.textEn}" của ${q.id}`).toBeGreaterThanOrEqual(0);
  await buttons.nth(idx).click();
}

interface Measure {
  scrollHeight: number;
  innerHeight: number;
  imageHeight: number | null;
  offenders: string[];
}

async function measure(page: Page, q: Q): Promise<Measure> {
  await page.waitForTimeout(150);
  return page.evaluate((alt) => {
    const innerHeight = window.innerHeight;
    const scrollHeight = document.documentElement.scrollHeight;
    const offenders: string[] = [];
    const sel =
      'ul[role="list"] button, main button, main input[type="text"], main [role="button"]';
    const seen = new Set<Element>();
    document.querySelectorAll(sel).forEach((el) => {
      if (seen.has(el)) return;
      seen.add(el);
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const label = (
        (el as HTMLElement).innerText ||
        el.getAttribute("aria-label") ||
        el.tagName
      )
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 30);
      if (r.bottom > innerHeight + 1 || r.top < -1) {
        offenders.push(
          `${el.tagName.toLowerCase()}[${label}] top=${Math.round(r.top)} bottom=${Math.round(r.bottom)}`
        );
      }
    });
    let imageHeight: number | null = null;
    if (alt) {
      const img = document.querySelector<HTMLElement>(`img[alt="${alt}"]`);
      if (img) imageHeight = img.getBoundingClientRect().height;
    }
    return { scrollHeight, innerHeight, imageHeight, offenders };
  }, q.promptImage?.alt ?? "");
}

function violations(label: string, q: Q, m: Measure): string[] {
  const out: string[] = [];
  if (m.scrollHeight > m.innerHeight + TOL) {
    out.push(
      `${q.id} ${label}: cuộn trang scrollHeight=${m.scrollHeight} > innerHeight=${m.innerHeight} (thừa ${m.scrollHeight - m.innerHeight}px)`
    );
  }
  for (const o of m.offenders) out.push(`${q.id} ${label}: ngoài khung nhìn ${o}`);
  if (m.imageHeight === null) out.push(`${q.id} ${label}: không thấy ảnh tranh`);
  else if (m.imageHeight < MIN_IMAGE_H)
    out.push(`${q.id} ${label}: ảnh cao ${Math.round(m.imageHeight)}px < ${MIN_IMAGE_H}px`);
  return out;
}

type State = "chua-lam" | "dung" | "thu-lai" | "giai-thich";

async function reachState(page: Page, q: Q, state: State) {
  await open(page, q.id);
  if (state === "chua-lam") return;
  if (state === "dung") {
    await respond(page, q, true);
    await page.getByRole("button", { name: "Kiểm tra" }).click();
    await expect(page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ })).toBeVisible();
    return;
  }
  await respond(page, q, false);
  await page.getByRole("button", { name: "Kiểm tra" }).click();
  const retry = page.getByRole("button", { name: /Thử lại/ });
  await expect(retry).toBeVisible();
  if (state === "thu-lai") return;
  await retry.click();
  await respond(page, q, false);
  await page.getByRole("button", { name: "Kiểm tra" }).click();
  await expect(page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ })).toBeVisible();
}

// Cho phép chạy với server khác cổng 3000 (vd E2E_BASE_URL=http://localhost:3100).
if (process.env.E2E_BASE_URL) test.use({ baseURL: process.env.E2E_BASE_URL });

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name.includes("mobile"),
    "File này tự đặt viewport; chỉ chạy dưới project desktop"
  );
  await mockSpeech(page);
  await page.goto("/");
});


for (const vp of VIEWPORTS) {
  const tag = `${vp.width}x${vp.height}`;

  test.describe(`không cuộn ${tag}`, () => {
    test.use({ viewport: vp });

    test(`${G1.length} câu G1: chưa làm + đã nộp (đúng) + Thử lại + giải thích @ ${tag}`, async ({
      page,
    }) => {
      test.setTimeout(240_000);
      // Không để bộ lọc theo chủ đề làm hụt phạm vi đã phủ (26 câu ở v0.2.0).
      expect(G1.length).toBeGreaterThanOrEqual(26);
      const all: string[] = [];
      for (const q of G1) {
        for (const st of ["chua-lam", "dung", "thu-lai", "giai-thich"] as State[]) {
          await reachState(page, q, st);
          all.push(...violations(st, q, await measure(page, q)));
        }
      }
      test.info().annotations.push({
        type: "G1",
        description: `${G1.length} câu x 4 trạng thái @ ${tag}; vi phạm=${all.length}`,
      });
      expect(all, all.join("\n")).toEqual([]);
    });

    test(`${OLD.length} câu cũ có tranh: chưa làm + đã nộp + Thử lại + giải thích @ ${tag}`, async ({
      page,
    }) => {
      test.setTimeout(240_000);
      const all: string[] = [];
      for (const q of OLD) {
        for (const st of ["chua-lam", "dung", "thu-lai", "giai-thich"] as State[]) {
          await reachState(page, q, st);
          all.push(...violations(st, q, await measure(page, q)));
        }
      }
      test.info().annotations.push({
        type: "OLD",
        description: `${OLD.length} câu x 4 trạng thái @ ${tag}; vi phạm=${all.length}`,
      });
      expect(all, all.join("\n")).toEqual([]);
    });
  });
}

// TD-04 (DA-2): nút Nghe ở thẻ đề vẫn còn sau khi nộp, cả ở trạng thái giải thích.
test.describe("nút Nghe ở thẻ đề sau khi nộp", () => {
  test.use({ viewport: { width: 1440, height: 760 } });

  test("chưa làm và giải thích (sai lần 2) đều có nút Nghe ở thẻ đề", async ({ page }) => {
    const card = page.locator('section[aria-labelledby="q-prompt"]');
    const listen = card.getByRole("button", { name: "Nghe phát âm tiếng Anh" });
    let checked = 0;
    for (const q of G1.slice(0, 6)) {
      await reachState(page, q, "chua-lam");
      if ((await listen.count()) === 0) continue; // câu không có văn bản nghe ở thẻ đề
      await reachState(page, q, "dung");
      await expect(listen, `${q.id} đã nộp`).toHaveCount(1);
      await reachState(page, q, "giai-thich");
      await expect(listen, `${q.id} giải thích`).toHaveCount(1);
      await expect(page.getByRole("button", { name: "Nghe lại" })).toBeVisible();
      checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
  });
});

test.describe("điện thoại 360x740", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("câu có tranh vẫn dùng được: bấm đáp án, Kiểm tra, thấy phản hồi", async ({ page }) => {
    const sample = [G1[0], G1[6], G1[12], G1[19], G1[25], OLD[0]].filter(Boolean);
    for (const q of sample) {
      await open(page, q.id);
      const img = page.locator(`img[alt="${q.promptImage!.alt}"]`);
      await expect(img).toBeVisible();
      await respond(page, q, true);
      const check = page.getByRole("button", { name: "Kiểm tra" });
      await check.scrollIntoViewIfNeeded();
      await check.click();
      const next = page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ });
      await expect(next).toBeVisible();
      await next.scrollIntoViewIfNeeded();
      await expect(next).toBeInViewport();
    }
  });
});

// Dạng khác: chỉ ghi nhận có cuộn hay không, không làm fail.
test.describe("dạng khác @ 1440x760 (chỉ báo cáo)", () => {
  test.use({ viewport: { width: 1440, height: 760 } });

  test("ghi nhận cuộn của matching, unscramble, spell-fill, listening-choice", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const kinds = ["matching", "unscramble", "spell-fill", "listening-choice"];
    for (const kind of kinds) {
      const sample = QUESTIONS.filter((q) => q.kind === kind).slice(0, 5);
      const rows: string[] = [];
      let scrolling = 0;
      for (const q of sample) {
        await open(page, q.id);
        await page.waitForTimeout(150);
        const m = await page.evaluate(() => ({
          s: document.documentElement.scrollHeight,
          h: window.innerHeight,
        }));
        const scrolls = m.s > m.h + TOL;
        if (scrolls) scrolling += 1;
        rows.push(`${q.id}:${scrolls ? `CUỘN(${m.s}>${m.h})` : "không cuộn"}`);
      }
      const desc = `${kind}: ${scrolling}/${sample.length} câu cuộn; ${rows.join(", ")}`;
      test.info().annotations.push({ type: `dạng ${kind}`, description: desc });
      console.log(`[BÁO CÁO] ${desc}`);
      expect(rows).toHaveLength(sample.length);
    }
  });
});
