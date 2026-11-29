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
