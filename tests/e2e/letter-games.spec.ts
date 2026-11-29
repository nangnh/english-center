import { test, expect } from "@playwright/test";
import { mockSpeech, answerCurrent } from "./helpers";

test.beforeEach(async ({ page }) => {
  await mockSpeech(page, true);
});

test("vòng có dạng điền chữ còn thiếu (spell-fill)", async ({ page }) => {
  await page.goto("/play/?round=round-1");
  let found = false;
  for (let i = 0; i < 20; i += 1) {
    const spellGroup = page.getByRole("group", { name: "Các chữ cái của từ" });
    if (await spellGroup.isVisible().catch(() => false)) {
      found = true;
      await expect(spellGroup.getByRole("textbox").first()).toBeVisible();
      break;
    }
    await answerCurrent(page);
    await page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ }).click();
  }
  expect(found).toBe(true);
});

test("vòng có dạng sắp xếp chữ cái (unscramble), ghép được bằng click", async ({
  page,
}) => {
  await page.goto("/play/?round=round-1");
  let found = false;
  for (let i = 0; i < 20; i += 1) {
    const tileList = page.getByRole("list", { name: "Chữ cái để chọn" });
    if (await tileList.isVisible().catch(() => false)) {
      found = true;
      const tiles = tileList.getByRole("button");
      const n = await tiles.count();
      expect(n).toBeGreaterThanOrEqual(2);
      // Ghép tất cả chữ rồi kiểm tra có phản hồi sau khi Kiểm tra.
      for (let k = 0; k < n; k += 1) {
        const enabled = tileList
          .getByRole("button")
          .and(page.locator("button:not([disabled])"))
          .first();
        if (await enabled.isVisible().catch(() => false)) await enabled.click();
      }
      await page.getByRole("button", { name: "Kiểm tra" }).click();
      // Đúng: hiện Tiếp theo. Sai lần 1: hiện Thử lại.
      await expect(
        page.getByRole("button", { name: /Tiếp theo|Xem kết quả|Thử lại/ })
      ).toBeVisible();
      break;
    }
    await answerCurrent(page);
    await page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ }).click();
  }
  expect(found).toBe(true);
});

// TD-13: unscramble bài học ở 1440x760, sai lần 2: không cuộn trang; hàng chữ đã dùng hết được ẩn.
test.describe("unscramble bài học @ 1440x760", () => {
  test.use({ viewport: { width: 1440, height: 760 } });

  test("sai lần 2: không cuộn, không còn hàng chữ để chọn", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.includes("mobile"), "Chỉ đo ở desktop");
    const ids = ["g-019", "g-041", "g-062", "g-082"]; // mỗi Unit một câu
    let checked = 0;
    for (const id of ids) {
      await page.goto("/");
      await page.evaluate((qid) => {
        const now = Date.now();
        localStorage.setItem(
          "english-garden:progress:v1",
          JSON.stringify({
            schemaVersion: 1,
            unlockedRoundIds: ["round-1"],
            bestByRound: {},
            attempts: [
              {
                id: `e2e-${qid}`,
                mode: "round",
                roundId: "lesson-01",
                questionIds: [qid],
                answersById: {},
                evaluationsById: {},
                currentIndex: 0,
                startedAtMs: now,
                deadlineMs: now + 30 * 60 * 1000,
                status: "playing",
                audioFallbackIds: [],
              },
            ],
            activeAttemptId: `e2e-${qid}`,
          })
        );
      }, id);
      await page.goto("/play/?round=lesson-01");
      const bank = page.getByRole("list", { name: "Chữ cái để chọn" });
      // Ghép ngược thứ tự hiển thị; nếu tình cờ đúng thì bỏ qua câu này.
      const wrongOnce = async () => {
        const n = await bank.getByRole("button").count();
        for (let k = n - 1; k >= 0; k -= 1) await bank.getByRole("button").nth(k).click();
        await page.getByRole("button", { name: "Kiểm tra" }).click();
      };
      await wrongOnce();
      const retry = page.getByRole("button", { name: /Thử lại/ });
      if (!(await retry.isVisible().catch(() => false))) continue;
      await retry.click();
      await wrongOnce();
      await expect(page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ })).toBeVisible();
      await expect(bank).toHaveCount(0);
      const extra = await page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight
      );
      expect(extra, `${id} cuộn ${extra}px`).toBeLessThanOrEqual(1);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
  });
});
