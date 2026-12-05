import { test, expect, type Locator, type Page } from "@playwright/test";
import { answerCurrent } from "./helpers";
import {
  mockSpeech,
  recordMediaPlays,
  openGame,
  startAndRun,
  runToEnd,
} from "./games-helpers";
import {
  SETS,
  answerItem,
  goNext,
  leaveMeet,
  openSounds,
  queueOf,
  resultRegion,
} from "./sounds-helpers";
import { FORBIDDEN_PATTERNS, FORBIDDEN_PHRASES } from "../../src/lib/review/labels";

// T-20 (run 2026-12-05-daily-review): chuỗi ngày học, REQ-7 và REQ-9.
// Ngày giả bằng page.clock; múi giờ bằng timezoneId của context. Chữ hiển thị viết nguyên văn
// theo GATE-CONTENT (C-6, C-9, C-12), không import từ src (trừ danh sách cụm cấm C-12).

const REVIEW_KEY = "english-garden:review:v1";

// ---- Ngày / giờ theo múi giờ ----

function offsetMs(tz: string, utcMs: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const g = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) - Math.floor(utcMs / 1000) * 1000;
}

/** Thời điểm (ms) của giờ treo tường h:mi ngày y-m-d tại múi giờ tz. */
function zoned(tz: string, y: number, m: number, d: number, h: number, mi: number): number {
  const guess = Date.UTC(y, m - 1, d, h, mi);
  let ms = guess - offsetMs(tz, guess);
  ms = guess - offsetMs(tz, ms);
  return ms;
}

const pad = (n: number) => String(n).padStart(2, "0");
/** 'YYYY-MM-DD' của ngày lịch (UTC thuần) cách `key` n ngày. */
function addDays(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

const WEEKDAYS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
function cellLabel(key: string, studied: boolean): string {
  const [y, m, d] = key.split("-").map(Number);
  const wd = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${wd} ${d}/${m}: ${studied ? "đã học" : "chưa học"}`;
}

// ---- Sổ mẫu ----

const QIDS = Array.from({ length: 10 }, (_, i) => `c-${String(i + 1).padStart(3, "0")}`);

interface SeedStore {
  entries?: boolean;
  studyDays?: string[];
  streak?: { lastDay: string | null; length: number };
  lastReviewDoneDay?: string | null;
}

/** Dựng sổ trước khi trang chạy (một lần mỗi context, không ghi đè khi chuyển trang). */
async function seed(page: Page, s: SeedStore) {
  const store = {
    schemaVersion: 1,
    entries: s.entries
      ? Object.fromEntries(
          QIDS.map((id, i) => [
            id,
            {
              wrongCount: 3,
              firstWrongAtMs: 1_700_000_000_000 + i,
              lastWrongAtMs: 1_700_000_000_000 + i,
              lastWrongDay: "2023-11-14",
              correctDays: [],
            },
          ]),
        )
      : {},
    studyDays: s.studyDays ?? [],
    streak: s.streak ?? { lastDay: null, length: 0 },
    lastReviewDoneDay: s.lastReviewDoneDay ?? null,
  };
  await page.addInitScript(
    ([key, json]) => {
      if (localStorage.getItem("__qa_seeded") === "1") return;
      localStorage.setItem("__qa_seeded", "1");
      localStorage.setItem(key, json);
    },
    [REVIEW_KEY, JSON.stringify(store)] as const,
  );
}

interface StoredReview {
  studyDays: string[];
  streak: { lastDay: string | null; length: number };
  lastReviewDoneDay: string | null;
  entries: Record<string, unknown>;
}
async function readStore(page: Page): Promise<StoredReview | null> {
  const raw = await page.evaluate((k) => localStorage.getItem(k), REVIEW_KEY);
  return raw === null ? null : (JSON.parse(raw) as StoredReview);
}

// ---- Thao tác ----

/** Nối từ với tranh (bài học dùng danh sách "Pictures"; helpers.ts chỉ biết cột tiếng Việt). */
async function matchPictures(page: Page) {
  const lefts = page.getByRole("list", { name: "Từ tiếng Anh" }).getByRole("button");
  const rights = page.getByRole("list", { name: "Pictures" }).getByRole("button");
  const n = await lefts.count();
  for (let k = 0; k < n; k += 1) {
    await lefts.nth(k).click();
    await rights.nth(k).click();
  }
}

/** Làm tuần tự `count` câu, chọn đáp án đầu tiên (sai lần 1 thì thử lại). */
async function answerAllQuestions(page: Page, count: number) {
  for (let i = 0; i < count; i += 1) {
    if (await page.getByRole("list", { name: "Pictures" }).isVisible().catch(() => false)) {
      await matchPictures(page);
      await page.getByRole("button", { name: "Kiểm tra" }).click();
      const retry = page.getByRole("button", { name: /Thử lại/ });
      if (await retry.isVisible().catch(() => false)) {
        await retry.click();
        await matchPictures(page);
        await page.getByRole("button", { name: "Kiểm tra" }).click();
      }
    } else {
      await answerCurrent(page);
    }
    await page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ }).click();
  }
}

const homeCard = (page: Page) => page.getByRole("region", { name: "Ôn tập hôm nay" });
const chip = (page: Page) => homeCard(page).getByText(/\d+ ngày (học|liên tiếp)/);
const CONTINUE = "Hôm nay mình học tiếp nhé!";

async function openHome(page: Page) {
  await page.goto("/");
  await expect(homeCard(page).getByRole("heading", { name: "Ôn tập hôm nay" })).toBeVisible();
  // Thẻ chỉ đổi nội dung sau mount: chờ một trong ba trạng thái.
  await expect(
    homeCard(page).getByText(/câu cần ôn|ôn xong\. Giỏi lắm|Chưa có câu cần ôn/),
  ).toBeVisible();
}

/** Làm trọn một lượt ôn 5 câu (cần sổ có ≥ 5 câu còn ôn được). */
async function doReview(page: Page) {
  await page.goto("/play/?round=review");
  await expect(page.getByText(/Câu 1\/5/).first()).toBeVisible();
  await answerAllQuestions(page, 5);
  await expect(page.getByRole("heading", { name: "Bé ôn xong rồi!" })).toBeVisible();
  // Ghi sổ nằm trong effect sau khi lượt kết thúc.
  await expect.poll(async () => (await readStore(page))?.lastReviewDoneDay ?? null).not.toBeNull();
}

function expectNoForbidden(text: string, where: string) {
  const lower = text.toLowerCase();
  for (const phrase of FORBIDDEN_PHRASES) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${phrase}(?![\\p{L}\\p{N}])`, "iu");
    expect(re.test(lower), `${where}: có cụm cấm "${phrase}"`).toBe(false);
  }
  for (const re of FORBIDDEN_PATTERNS) {
    expect(re.test(text), `${where}: khớp mẫu cấm ${re}`).toBe(false);
  }
}
const textOf = (loc: Locator) => loc.innerText();

// ---- Chuỗi qua nửa đêm, nhiều múi giờ ----

const ZONES = [
  { tz: "Asia/Ho_Chi_Minh", y: 2026, m: 12, d: 7 },
  // 08/03/2026 là ngày New York chuyển giờ mùa hè (ngày dài 23 giờ).
  { tz: "America/New_York", y: 2026, m: 3, d: 8 },
  { tz: "Pacific/Kiritimati", y: 2026, m: 12, d: 7 },
];

for (const z of ZONES) {
  test.describe(`chuỗi ngày ở ${z.tz}`, () => {
    test.use({ timezoneId: z.tz });
    test.beforeEach(async ({ page }) => {
      await mockSpeech(page);
    });

    const D = keyOf(z.y, z.m, z.d);
    const next = addDays(D, 1);
    const at = (key: string, h: number, mi: number) => {
      const [y, m, d] = key.split("-").map(Number);
      return zoned(z.tz, y, m, d, h, mi);
    };

    test("ôn lúc 23:59 rồi 00:01 hôm sau: chuỗi 1 → 2, chip đổi chữ", async ({ page }) => {
      await seed(page, { entries: true });
      await page.clock.install({ time: at(D, 23, 59) });
      await page.clock.setFixedTime(at(D, 23, 59));
      await doReview(page);
      let s = await readStore(page);
      expect(s!.studyDays).toEqual([D]);
      expect(s!.streak).toEqual({ lastDay: D, length: 1 });
      expect(s!.lastReviewDoneDay).toBe(D);

      await openHome(page);
      await expect(chip(page)).toHaveText(/1 ngày học/);
      await expect(chip(page)).not.toHaveText(/liên tiếp/);

      // Qua nửa đêm: ngày mới, chuỗi còn 1 (hôm qua có học), thẻ ôn lại "còn câu".
      await page.clock.setFixedTime(at(next, 0, 1));
      await openHome(page);
      await expect(chip(page)).toHaveText(/1 ngày học/);
      await expect(homeCard(page).getByText(/câu cần ôn/)).toBeVisible();

      await doReview(page);
      s = await readStore(page);
      expect(s!.studyDays).toEqual([D, next]);
      expect(s!.streak).toEqual({ lastDay: next, length: 2 });
      expect(s!.lastReviewDoneDay).toBe(next);

      await openHome(page);
      await expect(chip(page)).toHaveText(/2 ngày liên tiếp/);
      await expect(page.getByText(CONTINUE)).toHaveCount(0);
    });

    test("bỏ một ngày rồi học: chuỗi về 1", async ({ page }) => {
      const dayBeforeYesterday = addDays(D, -2);
      await seed(page, {
        entries: true,
        studyDays: [addDays(D, -4), addDays(D, -3), dayBeforeYesterday],
        streak: { lastDay: dayBeforeYesterday, length: 3 },
      });
      await page.clock.install({ time: at(D, 10, 0) });
      await page.clock.setFixedTime(at(D, 10, 0));

      // Trước khi học: chuỗi đã hết, chip ẩn, không có lời mời giữ chuỗi.
      await openHome(page);
      await expect(chip(page)).toHaveCount(0);
      await expect(page.getByText(CONTINUE)).toHaveCount(0);

      await doReview(page);
      const s = await readStore(page);
      expect(s!.streak).toEqual({ lastDay: D, length: 1 });
      expect(s!.studyDays).toEqual([addDays(D, -4), addDays(D, -3), dayBeforeYesterday, D]);

      await openHome(page);
      await expect(chip(page)).toHaveText(/1 ngày học/);
    });

    test("hôm qua có học, hôm nay chưa: giữ N và có lời mời", async ({ page }) => {
      const yesterday = addDays(D, -1);
      await seed(page, {
        entries: true,
        studyDays: [addDays(D, -3), addDays(D, -2), yesterday],
        streak: { lastDay: yesterday, length: 3 },
      });
      await page.clock.install({ time: at(D, 9, 30) });
      await page.clock.setFixedTime(at(D, 9, 30));

      await openHome(page);
      await expect(chip(page)).toHaveText(/3 ngày liên tiếp/);
      await expect(page.getByText(CONTINUE)).toBeVisible();
      expectNoForbidden(await textOf(homeCard(page)), "thẻ trang chủ");

      await doReview(page);
      await openHome(page);
      await expect(chip(page)).toHaveText(/4 ngày liên tiếp/);
      await expect(page.getByText(CONTINUE)).toHaveCount(0);
    });

    test("trang Tiến bộ: chuỗi N và lịch 7 ngày khớp dữ liệu, đúng thứ", async ({ page }) => {
      const studied = [addDays(D, -5), addDays(D, -2), addDays(D, -1), D];
      await seed(page, {
        studyDays: studied,
        streak: { lastDay: D, length: 3 },
        lastReviewDoneDay: null,
      });
      await page.clock.install({ time: at(D, 15, 0) });
      await page.clock.setFixedTime(at(D, 15, 0));
      await page.goto("/progress/");
      const section = page.getByRole("region", { name: "Chuỗi ngày học" });
      await expect(section.getByRole("heading", { name: "Chuỗi ngày học" })).toBeVisible();
      await expect(section.getByText("3 ngày liên tiếp")).toBeVisible();

      const expected: string[] = [];
      for (let i = 6; i >= 0; i -= 1) {
        const k = addDays(D, -i);
        expected.push(cellLabel(k, studied.includes(k)));
      }
      const labels = (await section.locator("li .sr-only").allInnerTexts()).map((t) => t.trim());
      expect(labels).toEqual(expected);

      // Cột theo thứ thật: mỗi ô nằm đúng cột T2…CN theo thứ của ngày đó.
      const heads = await section.locator("li").evaluateAll((els) =>
        els.map((e) => (e.children[1] as HTMLElement).innerText),
      );
      const cols = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
      const want = expected.map((_, idx) => {
        const k = addDays(D, -(6 - idx));
        const [y, m, d] = k.split("-").map(Number);
        return cols[(new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7];
      });
      expect(heads.map((t) => t.trim())).toEqual(want);
      expectNoForbidden(await textOf(section), "lịch Tiến bộ");
    });

    test("trước hôm qua: Tiến bộ ghi 0 ngày liên tiếp, lịch không có ngày cũ", async ({ page }) => {
      const old = addDays(D, -3);
      await seed(page, { studyDays: [old], streak: { lastDay: old, length: 4 } });
      await page.clock.install({ time: at(D, 15, 0) });
      await page.clock.setFixedTime(at(D, 15, 0));
      await page.goto("/progress/");
      const section = page.getByRole("region", { name: "Chuỗi ngày học" });
      await expect(section.getByText("0 ngày liên tiếp")).toBeVisible();
      // Ngày D-3 vẫn nằm trong 7 ngày gần nhất và vẫn là "đã học".
      await expect(section.locator("li .sr-only", { hasText: cellLabel(old, true) })).toHaveCount(1);
      await expect(section.locator("li .sr-only", { hasText: "đã học" })).toHaveCount(1);
    });
  });
}

// ---- Chip ẩn khi 0, "1 ngày học" khi 1, đồng hồ lùi ----

test.describe("chip và đồng hồ lùi", () => {
  test.use({ timezoneId: "Asia/Ho_Chi_Minh" });
  test.beforeEach(async ({ page }) => {
    await mockSpeech(page);
  });
  const TZ = "Asia/Ho_Chi_Minh";
  const D = "2026-12-07";
  const at = (key: string, h: number, mi: number) => {
    const [y, m, d] = key.split("-").map(Number);
    return zoned(TZ, y, m, d, h, mi);
  };

  test("trẻ mới (chuỗi 0): chip ẩn, không có lời mời", async ({ page }) => {
    await page.clock.install({ time: at(D, 8, 0) });
    await page.clock.setFixedTime(at(D, 8, 0));
    await openHome(page);
    await expect(chip(page)).toHaveCount(0);
    await expect(page.getByText(CONTINUE)).toHaveCount(0);
    await expect(homeCard(page).getByText("🔥")).toHaveCount(0);
  });

  test("chuỗi 1 hiện '🔥 1 ngày học', emoji ẩn với trình đọc màn hình", async ({ page }) => {
    await seed(page, { studyDays: [D], streak: { lastDay: D, length: 1 }, lastReviewDoneDay: D });
    await page.clock.install({ time: at(D, 8, 0) });
    await page.clock.setFixedTime(at(D, 8, 0));
    await openHome(page);
    await expect(chip(page)).toHaveText(/^\s*🔥\s*1 ngày học\s*$/);
    await expect(chip(page).locator('[aria-hidden="true"]')).toHaveText("🔥");
    await expect(page.getByText(CONTINUE)).toHaveCount(0);
  });

  test("đồng hồ lùi: chuỗi không âm, ngày đã ghi không mất", async ({ page }) => {
    await seed(page, {
      entries: true,
      studyDays: [addDays(D, -1), D],
      streak: { lastDay: D, length: 3 },
    });
    const back = addDays(D, -3);
    await page.clock.install({ time: at(back, 10, 0) });
    await page.clock.setFixedTime(at(back, 10, 0));

    // Thiết bị đang ở ngày trước ngày học gần nhất: hiện 0, không âm, không NaN.
    await openHome(page);
    await expect(chip(page)).toHaveCount(0);
    await page.goto("/progress/");
    const section = page.getByRole("region", { name: "Chuỗi ngày học" });
    await expect(section.getByText("0 ngày liên tiếp")).toBeVisible();
    const t = await textOf(section);
    expect(t).not.toMatch(/-\d|NaN|undefined/);

    // Học khi đồng hồ lùi: thêm ngày vào lịch, chuỗi đã lưu không bị đổi, không âm.
    await doReview(page);
    const s = await readStore(page);
    expect(s!.streak).toEqual({ lastDay: D, length: 3 });
    expect(s!.streak.length).toBeGreaterThanOrEqual(0);
    expect(s!.studyDays).toEqual([back, addDays(D, -1), D].sort());
    expect(s!.lastReviewDoneDay).toBe(back);
  });
});

// ---- Hoạt động nào tính ngày học ----

test.describe("chỉ ôn, bài học, luyện nhanh theo bài và Luyện âm tính ngày học", () => {
  test.use({ timezoneId: "Asia/Ho_Chi_Minh" });
  const NOON = zoned("Asia/Ho_Chi_Minh", 2026, 12, 7, 12, 0);
  const TODAY = "2026-12-07";

  test.beforeEach(async ({ page }) => {
    await mockSpeech(page);
    await recordMediaPlays(page);
    await page.clock.install({ time: NOON });
  });

  /** Chuỗi/ngày học trong khóa sổ (khóa chưa có nghĩa là chưa ghi gì). */
  async function studyDays(page: Page): Promise<string[]> {
    return (await readStore(page))?.studyDays ?? [];
  }

  test("ôn tập (REQ-7)", async ({ page }) => {
    await seed(page, { entries: true });
    await doReview(page);
    expect(await studyDays(page)).toEqual([TODAY]);
  });

  test("vòng bài học lesson-01 tính ngày học", async ({ page }) => {
    await page.goto("/play/?round=lesson-01");
    await expect(page.getByText(/Câu 1\/20/).first()).toBeVisible();
    await answerAllQuestions(page, 20);
    await expect(page).toHaveURL(/\/results\//);
    await expect.poll(() => studyDays(page)).toEqual([TODAY]);
    expect((await readStore(page))!.streak).toEqual({ lastDay: TODAY, length: 1 });
  });

  test("luyện nhanh theo bài quick-lesson-01 tính ngày học", async ({ page }) => {
    await page.goto("/play/?round=quick-lesson-01");
    await expect(page.getByText(/Câu 1\/5/).first()).toBeVisible();
    await answerAllQuestions(page, 5);
    await expect(page).toHaveURL(/\/results\//);
    await expect.poll(() => studyDays(page)).toEqual([TODAY]);
  });

  test("Luyện âm tính ngày học", async ({ page }) => {
    const set = SETS.find((s) => s.lessonId === "lesson-02")!;
    await openSounds(page, set);
    await leaveMeet(page);
    const queue = queueOf(set);
    for (let i = 0; i < queue.length; i += 1) {
      await answerItem(page, queue[i], "correct");
      await goNext(page, i === queue.length - 1);
    }
    await expect(resultRegion(page)).toBeVisible();
    await expect.poll(() => studyDays(page)).toEqual([TODAY]);
  });
});

test.describe("Góc chơi, vòng thi round-N, luyện nhanh theo chủ đề và đề thi thử không tính ngày học", () => {
  test.use({ timezoneId: "Asia/Ho_Chi_Minh" });
  const NOON = zoned("Asia/Ho_Chi_Minh", 2026, 12, 7, 12, 0);

  test.beforeEach(async ({ page }) => {
    await mockSpeech(page);
    await recordMediaPlays(page);
    await page.clock.install({ time: NOON });
  });

  async function expectNoStudyDay(page: Page) {
    const s = await readStore(page);
    if (s === null) return; // chưa ghi gì cũng là không tính
    expect(s.studyDays).toEqual([]);
    expect(s.streak).toEqual({ lastDay: null, length: 0 });
    expect(s.lastReviewDoneDay).toBeNull();
  }

  test("Góc chơi: chơi hết lượt không tính ngày học", async ({ page }) => {
    await openGame(page, "pairs");
    await startAndRun(page);
    await runToEnd(page);
    await expectNoStudyDay(page);
    await openHome(page);
    await expect(chip(page)).toHaveCount(0);
  });

  test("vòng thi round-1 làm đủ 20 câu không tính ngày học", async ({ page }) => {
    await page.goto("/play/?round=round-1");
    await expect(page.getByText(/Câu 1\/20/).first()).toBeVisible();
    await answerAllQuestions(page, 20);
    await expect(page).toHaveURL(/\/results\//);
    await expectNoStudyDay(page);
  });

  test("luyện nhanh theo chủ đề quick-animals không tính ngày học", async ({ page }) => {
    await page.goto("/play/?round=quick-animals");
    await expect(page.getByText(/Câu 1\/5/).first()).toBeVisible();
    await answerAllQuestions(page, 5);
    await expect(page).toHaveURL(/\/results\//);
    await expectNoStudyDay(page);
  });

  test("đề thi thử: nộp bài không tính ngày học", async ({ page }) => {
    await page.goto("/mock-exam/");
    await expect(page.getByText(/Câu 1 \/ 20/)).toBeVisible();
    await page.getByRole("button", { name: /Nộp bài ▷/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Nộp bài", exact: true }).click();
    await expect(page.getByText("Đã nộp bài")).toBeVisible();
    await expectNoStudyDay(page);
  });
});

// ---- Chữ cấm C-12 trên màn mới ----

test.describe("không có chữ cấm C-12", () => {
  test.use({ timezoneId: "Asia/Ho_Chi_Minh" });
  const TZ = "Asia/Ho_Chi_Minh";
  const D = "2026-12-07";
  const noon = zoned(TZ, 2026, 12, 7, 12, 0);

  test.beforeEach(async ({ page }) => {
    await mockSpeech(page);
    await page.clock.install({ time: noon });
    await page.clock.setFixedTime(noon);
  });

  test("thẻ trang chủ, màn kết thúc ôn, Sổ ôn tập và lịch ở /progress", async ({ page }) => {
    // Chuỗi đã đứt từ lâu: chữ vẫn không được trách móc.
    await seed(page, {
      entries: true,
      studyDays: [addDays(D, -10)],
      streak: { lastDay: addDays(D, -10), length: 6 },
    });
    await openHome(page);
    expectNoForbidden(await textOf(homeCard(page)), "thẻ trang chủ (chuỗi đã hết)");

    await doReview(page);
    expectNoForbidden(await textOf(page.locator("main")), "màn kết thúc lượt ôn");

    await openHome(page);
    expectNoForbidden(await textOf(homeCard(page)), "thẻ trang chủ (đã ôn)");

    await page.goto("/progress/");
    const book = page.getByRole("region", { name: "Sổ ôn tập" });
    await expect(book.getByRole("heading", { name: "Sổ ôn tập" })).toBeVisible();
    expectNoForbidden(await textOf(book), "Sổ ôn tập");
    const cal = page.getByRole("region", { name: "Chuỗi ngày học" });
    expectNoForbidden(await textOf(cal), "lịch chuỗi ngày");
  });
});
