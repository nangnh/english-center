import { test, expect } from "@playwright/test";
import { mockSpeech, answerCurrent } from "./helpers";

test("nối cặp bằng bàn phím trong vòng luyện", async ({ page }) => {
  await mockSpeech(page, true);
  // Vòng 1 chắc chắn có câu nối; duyệt tới khi gặp (hai danh sách cột).
  await page.goto("/play/?round=round-1");

  let foundMatching = false;
  for (let i = 0; i < 20; i += 1) {
    const leftList = page.getByRole("list", { name: "Từ tiếng Anh" });
    if (await leftList.isVisible().catch(() => false)) {
      foundMatching = true;
      const lefts = leftList.getByRole("button");
      const rights = page
        .getByRole("list", { name: "Nghĩa tiếng Việt" })
        .getByRole("button");
      const n = await lefts.count();
      for (let k = 0; k < n; k += 1) {
        // Dùng bàn phím: focus nút trái và nhấn Enter, rồi nút phải.
        await lefts.nth(k).focus();
        await page.keyboard.press("Enter");
        await rights.nth(k).focus();
        await page.keyboard.press("Enter");
      }
      await page.getByRole("button", { name: "Kiểm tra" }).click();
      // Sau khi nộp có phản hồi: nối đúng, hoặc mời thử lại (sai lần 1).
      const retry = page.getByRole("button", { name: /Thử lại/ });
      if (await retry.isVisible().catch(() => false)) {
        await expect(page.getByText(/thử lại nhé/i)).toBeVisible();
      } else {
        await expect(page.getByText(/Nối đúng cả 3 cặp/)).toBeVisible();
      }
      break;
    }
    // Không phải matching: trả lời rồi sang câu kế.
    await answerCurrent(page);
    await page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ }).click();
  }

  expect(foundMatching).toBe(true);
});
