import { test, expect, type Page } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { mockSpeech, answerAllQuestions } from "./helpers";

// T-21 (run 2026-12-05-daily-review) — REQ-6, REQ-9, REQ-11.
// Bố cục thẻ "Ôn tập hôm nay" (trang chủ), màn lượt ôn /play/?round=review và Sổ ôn tập ở /progress/
// tại 360×740 và 1440×760. File tự đặt viewport nên chỉ chạy dưới project desktop.
// Sổ ôn tập được dựng thẳng trong localStorage (khóa/schema thật, đọc từ src/lib/review/storage.ts).

const REVIEW_KEY = "english-garden:review:v1";
const PROGRESS_KEY = "english-garden:progress:v1";
const SHOT_DIR =
  "/Users/nang/Projects/ioe-grade2/.ai/runs/2026-12-05-daily-review/artifacts/qa-logs/e2e/screens";
mkdirSync(SHOT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: "360x740", width: 360, height: 740 },
  { name: "1440x760", width: 1440, height: 760 },
];

interface QJson {
  id: string;
  kind: string;
  answerEn?: string;
}
const readJson = (f: string): QJson[] => JSON.parse(readFileSync(join(process.cwd(), f), "utf8"));
const ALL_Q: QJson[] = [
  ...readJson("src/data/questions.json"),
  ...readJson("src/data/lesson-questions.json"),
];
const ROUNDS: { id: string }[] = JSON.parse(
  readFileSync(join(process.cwd(), "src/data/rounds.json"), "utf8")
);

// Câu spell-fill/unscramble có từ đích duy nhất: 10 từ ngắn + 2 từ dài (grandmother, volleyball).
function firstQuestionByWord(): Map<string, string> {
  const m = new Map<string, string>();
  for (const q of ALL_Q) {
    if ((q.kind === "spell-fill" || q.kind === "unscramble") && q.answerEn && !m.has(q.answerEn)) {
      m.set(q.answerEn, q.id);
    }
  }
  return m;
}
const BY_WORD = firstQuestionByWord();
const LONG_WORDS = ["grandmother", "volleyball"];
const SHORT_IDS = [...BY_WORD.entries()]
  .filter(([w]) => !LONG_WORDS.includes(w))
  .slice(0, 10)
  .map(([, id]) => id);
const BOOK_IDS = [...SHORT_IDS, ...LONG_WORDS.map((w) => BY_WORD.get(w) as string)];
// 5 câu chọn đáp án cho lượt ôn (làm được bằng helper chung).
const CHOICE_IDS = readJson("src/data/questions.json")
  .filter((q) => q.kind === "choice")
  .slice(0, 5)
  .map((q) => q.id);

type CardState = "due" | "done-today" | "empty";

interface SeedOpts {
  ids: string[];
  cardState: CardState | "book";
  withProgress: boolean;
}

// Dựng sổ ôn tập + tiến bộ trong trình duyệt (ngày lịch theo giờ thiết bị, như app).
async function seed(page: Page, o: SeedOpts) {
  await page.goto("/");
  await page.evaluate(
    ({ o, REVIEW_KEY, PROGRESS_KEY, roundId }) => {
      const DAY = 86_400_000;
      const pad = (n: number) => String(n).padStart(2, "0");
      const key = (ms: number) => {
        const d = new Date(ms);
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      };
      const now = Date.now();
      const entries: Record<string, unknown> = {};
      o.ids.forEach((id, i) => {
        entries[id] = {
          wrongCount: 1 + (i % 5),
          firstWrongAtMs: now - 3 * DAY,
          lastWrongAtMs: now - 2 * DAY + i * 1000,
          lastWrongDay: key(now - 2 * DAY),
          correctDays: [],
        };
      });
      const empty = o.cardState === "empty";
      const studyDays = empty
        ? []
        : [key(now - 3 * DAY), key(now - 2 * DAY), key(now - DAY), key(now)];
      const store = {
        schemaVersion: 1,
        entries: empty ? {} : entries,
        studyDays,
        streak: empty ? { lastDay: null, length: 0 } : { lastDay: key(now), length: 4 },
        lastReviewDoneDay: o.cardState === "done-today" ? key(now) : null,
      };
      localStorage.setItem(REVIEW_KEY, JSON.stringify(store));
      if (o.withProgress) {
        localStorage.setItem(
          PROGRESS_KEY,
          JSON.stringify({
            schemaVersion: 1,
            unlockedRoundIds: [roundId],
            bestByRound: { [roundId]: { score: 100, timeMs: 600_000, achievedAtMs: now } },
            attempts: [],
            activeAttemptId: null,
          })
        );
      }
    },
    { o, REVIEW_KEY, PROGRESS_KEY, roundId: ROUNDS[0].id }
  );
}

// Ghi lại chiều cao thẻ ôn tập mỗi lần DOM đổi (kể cả khung trước khi sổ nạp xong).
async function trackReviewCard(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __rv: { h: number; text: string }[] };
    w.__rv = [];
    const rec = () => {
      const h1 = document.getElementById("review-h");
      const sec = h1?.closest("section");
      if (!sec) return;
      const h = Math.round(sec.getBoundingClientRect().height * 10) / 10;
      const text = sec.textContent ?? "";
      const last = w.__rv[w.__rv.length - 1];
      if (!last || last.h !== h || last.text !== text) w.__rv.push({ h, text });
    };
    new MutationObserver(rec).observe(document, { childList: true, subtree: true, characterData: true });
    document.addEventListener("DOMContentLoaded", rec);
  });
}

async function noOverflow(page: Page, vw: number) {
  const m = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    bw: document.body.scrollWidth,
    iw: window.innerWidth,
  }));
  expect(m.sw, `scrollWidth ${m.sw} > viewport ${vw}`).toBeLessThanOrEqual(vw);
  expect(m.bw, `body.scrollWidth ${m.bw} > viewport ${vw}`).toBeLessThanOrEqual(vw);
}

// Mọi phần tử tương tác nhìn thấy phải ≥ 44×44 (bỏ qua phần tử ẩn/sr-only 1px).
async function touchTargets(page: Page) {
  const small = await page.evaluate(() => {
    const out: string[] = [];
    const sel = 'a[href], button, input, select, textarea, [role="button"], [role="link"], summary';
    document.querySelectorAll<HTMLElement>(sel).forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") return;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) return; // sr-only / skip link ẩn
      if (el.closest('[aria-hidden="true"]')) return;
      if (r.width < 43.5 || r.height < 43.5) {
        const label = el.getAttribute("aria-label") || (el.textContent ?? "").trim().slice(0, 30);
        out.push(`${el.tagName.toLowerCase()} "${label}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
    });
    return out;
  });
  expect(small, `phần tử chạm < 44px: ${small.join("; ")}`).toEqual([]);
}

async function noPageScroll(page: Page, vw: number, vh: number) {
  const m = await page.evaluate(() => ({
    sh: document.documentElement.scrollHeight,
    sw: document.documentElement.scrollWidth,
  }));
  expect(m.sw, `scrollWidth ${m.sw} > ${vw}`).toBeLessThanOrEqual(vw);
  expect(m.sh, `scrollHeight ${m.sh} > viewport ${vh}`).toBeLessThanOrEqual(vh);
}

const shot = (page: Page, name: string, fullPage = false) =>
  page.screenshot({ path: join(SHOT_DIR, `${name}.png`), fullPage });

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes("mobile"), "File tự đặt viewport; chỉ chạy dưới project desktop");
  await mockSpeech(page, true);
});

for (const vp of VIEWPORTS) {
  test.describe(`${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    for (const state of ["due", "done-today", "empty"] as CardState[]) {
      test(`trang chủ, thẻ ôn tập ${state}`, async ({ page }) => {
        const errors: string[] = [];
        page.on("console", (m) => {
          if (m.type() === "error") errors.push(m.text());
        });
        page.on("pageerror", (e) => errors.push(String(e)));
        await seed(page, { ids: BOOK_IDS, cardState: state, withProgress: true });
        await trackReviewCard(page);
        await page.goto("/");

        const cta = page.getByRole("link", { name: /Học tiếp/ });
        await expect(cta).toBeVisible();
        const card = page.getByRole("region", { name: "Ôn tập hôm nay" });
        await expect(card).toBeVisible();
        // Chờ sổ nạp xong theo trạng thái.
        const ready =
          state === "due"
            ? page.getByRole("link", { name: /^Ôn ngay \d+ câu$/ })
            : state === "done-today"
              ? page.getByRole("link", { name: /^Ôn thêm \d+ câu$/ })
              : page.getByRole("link", { name: /^Học Bài \d+$/ });
        await expect(ready).toBeVisible();
        await page.waitForTimeout(300);

        // Thẻ nằm ngay dưới thẻ chào: là section kế tiếp theo chiều dọc, cách ≤ 40px.
        const geo = await page.evaluate(() => {
          const hero = document.getElementById("hero-h")?.closest("section") as HTMLElement;
          const rv = document.getElementById("review-h")?.closest("section") as HTMLElement;
          const hb = hero.getBoundingClientRect();
          const rb = rv.getBoundingClientRect();
          const between = [...document.querySelectorAll("main section")]
            .filter((s) => s !== hero && s !== rv)
            .filter((s) => {
              const r = s.getBoundingClientRect();
              return r.top >= hb.bottom - 1 && r.top < rb.top - 1;
            }).length;
          return { heroBottom: hb.bottom, reviewTop: rb.top, between, reviewH: rb.height };
        });
        expect(geo.between, "có section chen giữa thẻ chào và thẻ ôn tập").toBe(0);
        expect(geo.reviewTop - geo.heroBottom).toBeGreaterThanOrEqual(-1);
        expect(geo.reviewTop - geo.heroBottom, "khoảng cách thẻ ôn tập với thẻ chào").toBeLessThanOrEqual(40);

        // "Học tiếp" vẫn là phần tử bấm được lớn nhất của trang (diện tích).
        const areas = await page.evaluate(() => {
          const sel = 'a[href], button, input, select, textarea, [role="button"]';
          const list: { label: string; area: number }[] = [];
          document.querySelectorAll<HTMLElement>(sel).forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.width <= 1 || r.height <= 1) return;
            if (getComputedStyle(el).visibility === "hidden") return;
            const label = el.getAttribute("aria-label") || (el.textContent ?? "").trim().slice(0, 30);
            list.push({ label, area: r.width * r.height });
          });
          return list.sort((a, b) => b.area - a.area);
        });
        expect(areas[0].label, `phần tử lớn nhất: ${JSON.stringify(areas.slice(0, 3))}`).toMatch(/Học tiếp/);
        const ctaBox = (await cta.boundingBox())!;
        const reviewBtn = await ready.boundingBox();
        expect(reviewBtn!.width * reviewBtn!.height).toBeLessThan(ctaBox.width * ctaBox.height);

        await noOverflow(page, vp.width);
        await touchTargets(page);

        // Không nhảy bố cục lớn khi sổ nạp: so chiều cao thẻ lúc xuất hiện đầu tiên với lúc xong.
        const hist = await page.evaluate(
          () => (window as unknown as { __rv: { h: number; text: string }[] }).__rv
        );
        expect(hist.length).toBeGreaterThan(0);
        const first = hist[0].h;
        const last = hist[hist.length - 1].h;
        test.info().annotations.push({
          type: "card-height",
          description: `${state} ${vp.name}: trước=${first} sau=${last} (${hist.length} lần đổi)`,
        });
        console.log(`CARD-HEIGHT ${state} ${vp.name}: first=${first} last=${last} changes=${hist.length}`);
        expect(Math.abs(last - first), `thẻ nhảy ${first} -> ${last}`).toBeLessThanOrEqual(40);

        // Không lỗi hydration khi khóa sổ có dữ liệu.
        const hyd = errors.filter((e) => /hydrat|418|423|425|did not match/i.test(e));
        expect(hyd, hyd.join("\n")).toEqual([]);

        // Heading không nhảy cấp: h1 (nếu có) → h2 → h3.
        const levels = await page.evaluate(() =>
          [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => Number(h.tagName[1]))
        );
        for (let i = 1; i < levels.length; i += 1) {
          expect(levels[i] - levels[i - 1], `heading nhảy cấp ${levels.join(",")}`).toBeLessThanOrEqual(1);
        }
        // Tên truy cập của link/nút trong thẻ không rỗng.
        const names = await card.getByRole("link").evaluateAll((els) =>
          els.map((e) => (e.getAttribute("aria-label") || e.textContent || "").trim())
        );
        expect(names.length).toBeGreaterThan(0);
        for (const n of names) expect(n.length).toBeGreaterThan(0);

        await shot(page, `home-${state}-${vp.name}`, true);
      });
    }

    // REQ-12 chỉ yêu cầu màn lượt ôn KHÔNG CUỘN NGANG. Màn làm bài hiện có (vd /play/?round=quick-animals)
    // cũng cuộn dọc ở 360x740, nên ở viewport hẹp chỉ kiểm không cuộn ngang + chạm ≥44.
    // Ở viewport rộng (≥1280 ngang) vẫn khẳng định không cuộn dọc.
    const assertPlaying = (page: Page) =>
      vp.width >= 1280 ? noPageScroll(page, vp.width, vp.height) : noOverflow(page, vp.width);
    test("lượt ôn đang làm không cuộn ngang", async ({ page }) => {
      await seed(page, { ids: CHOICE_IDS, cardState: "due", withProgress: false });
      await page.goto("/play/?round=review");
      await expect(page.getByText(/Câu 1\/5/).first()).toBeVisible();
      await page.waitForTimeout(300);
      await assertPlaying(page);
      await touchTargets(page);
      await shot(page, `review-playing-${vp.name}`);
      // Sau khi trả lời (trạng thái có phản hồi) cũng không cuộn.
      await page.locator('ul[role="list"] button:not([disabled])').first().click();
      await page.getByRole("button", { name: "Kiểm tra" }).click();
      await page.waitForTimeout(300);
      await assertPlaying(page);
      await shot(page, `review-feedback-${vp.name}`);
    });

    test("màn kết thúc lượt ôn không cuộn", async ({ page }) => {
      await seed(page, { ids: CHOICE_IDS, cardState: "due", withProgress: false });
      await page.goto("/play/?round=review");
      await expect(page.getByText(/Câu 1\/5/).first()).toBeVisible();
      await answerAllQuestions(page, 5);
      await expect(page.getByRole("heading", { name: "Bé ôn xong rồi!" })).toBeVisible();
      await expect(page).toHaveURL(/round=review/);
      await page.waitForTimeout(300);
      await noPageScroll(page, vp.width, vp.height);
      await touchTargets(page);
      await shot(page, `review-finished-${vp.name}`);
    });

    test("lượt ôn khi sổ trống không cuộn", async ({ page }) => {
      await seed(page, { ids: [], cardState: "empty", withProgress: false });
      await page.goto("/play/?round=review");
      await expect(page.getByText("Hôm nay không còn câu cần ôn.")).toBeVisible();
      await noPageScroll(page, vp.width, vp.height);
      await touchTargets(page);
      await shot(page, `review-empty-${vp.name}`);
    });

    test("/progress/ có sổ 12 mục và lịch, không tràn, từ dài không bị cắt", async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      page.on("pageerror", (e) => errors.push(String(e)));
      await seed(page, { ids: BOOK_IDS, cardState: "due", withProgress: true });
      await page.goto("/progress/");
      await expect(page.getByRole("heading", { name: "Sổ ôn tập" })).toBeVisible();
      await expect(page.getByText("12 câu đang chờ ôn")).toBeVisible();
      await expect(page.getByRole("heading", { name: "Chuỗi ngày học" })).toBeVisible();
      await page.waitForTimeout(300);
      await noOverflow(page, vp.width);
      await touchTargets(page);

      for (const word of LONG_WORDS) {
        const el = page.locator("#book-h").locator("xpath=..").locator(`li span[lang="en"]`, { hasText: word });
        await expect(el).toBeVisible();
        const clip = await el.evaluate((node, vw) => {
          const li = node.closest("li") as HTMLElement;
          const card = node.closest(".eg-card") as HTMLElement;
          const r = node.getBoundingClientRect();
          const c = card.getBoundingClientRect();
          return {
            right: r.right,
            cardRight: c.right,
            vw,
            liOverflow: li.scrollWidth - li.clientWidth,
            spanOverflow: (node as HTMLElement).scrollWidth - (node as HTMLElement).clientWidth,
            text: (node.textContent ?? "").trim(),
          };
        }, vp.width);
        expect(clip.text).toBe(word);
        expect(clip.right, `${word} vượt khung thẻ`).toBeLessThanOrEqual(clip.cardRight + 0.5);
        expect(clip.right, `${word} vượt viewport`).toBeLessThanOrEqual(vp.width);
        expect(clip.liOverflow, `${word}: li bị cắt`).toBeLessThanOrEqual(0);
        expect(clip.spanOverflow, `${word}: bị cắt`).toBeLessThanOrEqual(0);
      }

      // 7 ô lịch đều nằm trong khung.
      const cal = await page.evaluate(() => {
        const sec = document.getElementById("streak-h")?.closest("section") as HTMLElement;
        const card = sec.querySelector(".eg-card") as HTMLElement;
        const cr = card.getBoundingClientRect();
        const cells = [...sec.querySelectorAll("ol > li")].map((li) => li.getBoundingClientRect());
        return { n: cells.length, ok: cells.every((r) => r.left >= cr.left - 0.5 && r.right <= cr.right + 0.5) };
      });
      expect(cal.n).toBe(7);
      expect(cal.ok, "ô lịch vượt khung thẻ").toBe(true);

      const hyd = errors.filter((e) => /hydrat|418|423|425|did not match/i.test(e));
      expect(hyd, hyd.join("\n")).toEqual([]);
      const levels = await page.evaluate(() =>
        [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => Number(h.tagName[1]))
      );
      for (let i = 1; i < levels.length; i += 1) {
        expect(levels[i] - levels[i - 1], `heading nhảy cấp ${levels.join(",")}`).toBeLessThanOrEqual(1);
      }
      await shot(page, `progress-book-${vp.name}`, true);
    });
  });
}
