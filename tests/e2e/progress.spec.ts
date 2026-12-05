import { test, expect } from "@playwright/test";

test("tiến bộ: ghi rõ trên thiết bị này và không liên kết IOE", async ({
  page,
}) => {
  await page.goto("/progress");
  await expect(
    page.getByRole("heading", { name: "Tiến bộ" })
  ).toBeVisible();
  await expect(page.getByText(/Trên thiết bị này/i).first()).toBeVisible();
  await expect(page.getByText(/Không liên kết.*IOE/i)).toBeVisible();
});

test("xóa dữ liệu cần xác nhận hai bước", async ({ page }) => {
  // Seed để có dữ liệu rồi xóa.
  await page.addInitScript(() => {
    const progress = {
      schemaVersion: 1,
      unlockedRoundIds: ["round-1", "round-2", "round-3"],
      bestByRound: { "round-1": { score: 200, timeMs: 1000, achievedAtMs: 1 } },
      attempts: [],
      activeAttemptId: null,
    };
    window.localStorage.setItem(
      "english-garden:progress:v1",
      JSON.stringify(progress)
    );
  });
  await page.goto("/progress");
  await expect(page.getByText("Đã mở khóa: 3/8 vòng")).toBeVisible();

  // Bước 1: hiện nút xác nhận.
  await page.getByRole("button", { name: /Xóa dữ liệu…/ }).click();
  await expect(
    page.getByRole("button", { name: /Bấm lần nữa để xác nhận/ })
  ).toBeVisible();

  // Bước 2: xác nhận xóa -> về 1/8.
  await page.getByRole("button", { name: /Bấm lần nữa để xác nhận/ }).click();
  await expect(page.getByText("Đã mở khóa: 1/8 vòng")).toBeVisible();
});

// TD-02 (CR-6): 5 lần thi thử tốt nhất trên trang tiến bộ; nút xóa xóa cả kết quả thi thử (Q2).
const MOCK_KEY = "english-garden:mock-exam:v1";

test("tiến bộ: chưa thi thử thì có lối vào Đề thi thử", async ({ page }) => {
  await page.goto("/progress");
  const section = page.locator('section[aria-labelledby="mock-h"]');
  await expect(section.getByRole("heading", { name: "Đề thi thử" })).toBeVisible();
  await expect(section.getByText("Bé chưa làm đề thi thử nào.")).toBeVisible();
  await expect(section.getByRole("link", { name: "Làm đề thi thử" })).toHaveAttribute(
    "href",
    /\/mock-exam\/?$/
  );
});

test("tiến bộ: hiện kết quả thi thử theo hạng và xóa cùng dữ liệu", async ({ page }) => {
  await page.goto("/progress");
  await page.evaluate((key) => {
    const r = (id: string, score: number, timeMs: number, correct: number) => ({
      id,
      score,
      maxScore: 200,
      correct,
      answered: 20,
      totalQuestions: 20,
      timeMs,
      submitReason: "manual",
      achievedAtMs: Date.UTC(2026, 10, 28, 3),
    });
    // Lưu lộn thứ tự: trang phải xếp điểm cao trước.
    localStorage.setItem(
      key,
      JSON.stringify({ schemaVersion: 1, best: [r("b", 120, 600000, 12), r("a", 180, 500000, 18)] })
    );
  }, MOCK_KEY);
  await page.reload();

  const items = page.locator('section[aria-labelledby="mock-h"] ol > li');
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText("1. 180/200 điểm");
  await expect(items.nth(0)).toContainText("Đúng 18/20 câu");
  await expect(items.nth(0)).toContainText("28/11/2026");
  await expect(items.nth(1)).toContainText("2. 120/200 điểm");

  await page.getByRole("button", { name: /Xóa dữ liệu…/ }).click();
  await page.getByRole("button", { name: /Bấm lần nữa để xác nhận/ }).click();
  await expect(page.getByText("Bé chưa làm đề thi thử nào.")).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), MOCK_KEY)).toBeNull();
});

// T-22 (run 2026-12-05-daily-review) — REQ-6, REQ-10, REQ-13: Sổ ôn tập, lịch chuỗi ngày và nút xóa.
const REVIEW_KEY = "english-garden:review:v1";
const GAMES_KEY = "english-garden:games:v1";
const PHONICS_KEY = "english-garden:phonics:v1";
// C-10 (artifacts/review-content-decisions.md), nguyên văn.
const C10 =
  "Thao tác này xóa toàn bộ điểm, huy hiệu, tiến bộ, kết quả đề thi thử, kỷ lục Góc chơi, kết quả Luyện âm, sổ ôn tập và chuỗi ngày trên thiết bị này.";

/** Dựng sổ ôn tập (c-001 "cat" sai 2 lần, c-002 "dog" sai 1 lần) + chuỗi 3 ngày tới hôm nay; kèm khóa games/phonics. */
async function seedReview(page: import("@playwright/test").Page) {
  await page.goto("/progress");
  await page.evaluate(
    ({ review, games, phonics }) => {
      const key = (offset: number) => {
        const d = new Date();
        d.setDate(d.getDate() - offset);
        const p = (n: number) => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
      };
      const yesterdayMs = Date.now() - 24 * 3600 * 1000;
      const entry = (wrongCount: number) => ({
        wrongCount,
        firstWrongAtMs: yesterdayMs,
        lastWrongAtMs: yesterdayMs,
        lastWrongDay: key(1),
        correctDays: [],
      });
      localStorage.setItem(
        review,
        JSON.stringify({
          schemaVersion: 1,
          entries: { "c-001": entry(2), "c-002": entry(1) },
          studyDays: [key(2), key(1), key(0)],
          streak: { lastDay: key(0), length: 3 },
          lastReviewDoneDay: null,
        })
      );
      localStorage.setItem(games, JSON.stringify({ schemaVersion: 1, best: {} }));
      localStorage.setItem(phonics, JSON.stringify({ schemaVersion: 1, best: {} }));
    },
    { review: REVIEW_KEY, games: GAMES_KEY, phonics: PHONICS_KEY }
  );
  await page.reload();
}

test("tiến bộ: sổ ôn tập và lịch chuỗi ngày hiện đúng dữ liệu", async ({ page }) => {
  await seedReview(page);

  const book = page.locator('section[aria-labelledby="book-h"]');
  await expect(book.getByRole("heading", { name: "Sổ ôn tập" })).toBeVisible();
  await expect(book.getByText("2 câu đang chờ ôn")).toBeVisible();
  await expect(book.getByText(/cat\s*· 2 lần sai/)).toBeVisible();
  await expect(book.getByText(/dog\s*· 1 lần sai/)).toBeVisible();

  const cal = page.locator('section[aria-labelledby="streak-h"]');
  await expect(cal.getByRole("heading", { name: "Chuỗi ngày học" })).toBeVisible();
  await expect(cal.getByText("3 ngày liên tiếp", { exact: true })).toBeVisible();
  await expect(cal.locator("ol > li")).toHaveCount(7);
  await expect(cal.locator("li .sr-only", { hasText: ": đã học" })).toHaveCount(3);
  await expect(cal.locator("li .sr-only", { hasText: ": chưa học" })).toHaveCount(4);
});

test("tiến bộ: mô tả nút xóa đúng C-10 và còn 'Không thể hoàn tác.'", async ({ page }) => {
  await page.goto("/progress");
  const card = page.locator('section[aria-labelledby="reset-h"]');
  await expect(card.getByText(C10, { exact: false })).toBeVisible();
  await expect(card.locator("p").first()).toHaveText(`${C10} Không thể hoàn tác.`);
});

test("tiến bộ: xóa dữ liệu xóa khóa ôn tập, games, phonics; sổ trống, chuỗi 0, trang chủ 'empty'", async ({
  page,
}) => {
  await seedReview(page);
  const get = (key: string) => page.evaluate((k) => localStorage.getItem(k), key);
  expect(await get(REVIEW_KEY)).not.toBeNull();

  await page.getByRole("button", { name: /Xóa dữ liệu…/ }).click();
  await page.getByRole("button", { name: /Bấm lần nữa để xác nhận/ }).click();

  const book = page.locator('section[aria-labelledby="book-h"]');
  await expect(book.getByText("Chưa có từ nào cần ôn.")).toBeVisible();
  await expect(book.getByText("0 câu đang chờ ôn")).toBeVisible();
  await expect(
    page.locator('section[aria-labelledby="streak-h"]').getByText("0 ngày liên tiếp", { exact: true })
  ).toBeVisible();
  expect(await get(REVIEW_KEY)).toBeNull();
  expect(await get(GAMES_KEY)).toBeNull();
  expect(await get(PHONICS_KEY)).toBeNull();

  await page.goto("/");
  await expect(page.getByText("Chưa có câu cần ôn.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Học Bài 1" })).toHaveAttribute(
    "href",
    /\/play\/\?round=lesson-01$/
  );
});

test("tiến bộ: bấm Hủy giữ nguyên sổ ôn tập và các khóa khác", async ({ page }) => {
  await seedReview(page);
  const get = (key: string) => page.evaluate((k) => localStorage.getItem(k), key);
  const before = await get(REVIEW_KEY);

  await page.getByRole("button", { name: /Xóa dữ liệu…/ }).click();
  await expect(page.getByRole("button", { name: /Bấm lần nữa để xác nhận/ })).toBeVisible();
  await page.getByRole("button", { name: "Hủy", exact: true }).click();

  // Về bước 1; chưa xác nhận nên không xóa gì.
  await expect(page.getByRole("button", { name: /Xóa dữ liệu…/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Bấm lần nữa để xác nhận/ })).toHaveCount(0);
  expect(await get(REVIEW_KEY)).toBe(before);
  expect(await get(GAMES_KEY)).not.toBeNull();
  expect(await get(PHONICS_KEY)).not.toBeNull();
  await expect(
    page.locator('section[aria-labelledby="book-h"]').getByText("2 câu đang chờ ôn")
  ).toBeVisible();
  await expect(
    page.locator('section[aria-labelledby="streak-h"]').getByText("3 ngày liên tiếp", { exact: true })
  ).toBeVisible();
});
