import { test, expect, type Page } from "@playwright/test";
import { answerCurrent } from "./helpers";

// Trang chủ dùng bố cục kết hợp: >= 1024px là phương án A (desktop),
// < 1024px là phương án B (mobile). Khối của bố cục kia ẩn bằng display:none.
function isDesktop(page: Page): boolean {
  return (page.viewportSize()?.width ?? 0) >= 1024;
}

test("trang chủ hiển thị hero, lộ trình vòng và các lối vào chính", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /English Garden/i })
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Chào bé!" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Bắt đầu/ })).toBeVisible();
  const desktop = isDesktop(page);
  const pathHeading = page.getByRole("heading", { name: "Vòng luyện" });
  if (desktop) {
    await expect(pathHeading).toBeVisible();
  } else {
    await expect(pathHeading).toHaveCount(0);
  }
  await expect(page.getByRole("heading", { name: /^Luyện nhanh/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tiến bộ" })).toBeVisible();
  // Lộ trình: vòng 1 đang học, vòng 2 khóa.
  // Desktop: nút vòng là link; mobile: hàng chấm chỉ hiển thị (img).
  await expect(
    page.getByRole(desktop ? "link" : "img", { name: /Vòng 1, đang học/ })
  ).toBeVisible();
  await expect(page.getByRole("img", { name: /Vòng 2, khóa/ })).toBeVisible();
});

test("không tràn ngang ở màn hình 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
  const clientW = await page.evaluate(() => document.documentElement.clientWidth);
  expect(scrollW).toBeLessThanOrEqual(clientW + 1);
});

test("điều hướng chủ đề và vòng", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("heading", { name: /^Luyện nhanh/ }).click();
  await expect(page).toHaveURL(/\/topics/);
  await page.goBack();
  await page
    .getByRole("link", { name: isDesktop(page) ? "Xem tất cả vòng" : "Chọn vòng khác" })
    .click();
  await expect(page).toHaveURL(/\/rounds/);
  // Vòng 1 mở, vòng 2 khóa.
  await expect(page.getByText("Vòng 1", { exact: true })).toBeVisible();
  await expect(page.getByText("Chưa mở khóa").first()).toBeVisible();
});

test("nút Học tiếp đưa vào vòng đang làm dở", async ({ page }) => {
  await page.goto("/play/?round=round-1");
  await answerCurrent(page);
  await page.getByRole("button", { name: /Tiếp theo/ }).click();
  await expect(page.getByText(/Câu 2\/20/)).toBeVisible();

  await page.goto("/");
  await expect(page.getByText("Vòng 1 đang chờ bé")).toBeVisible();
  await expect(page.getByText("Câu 2/20")).toBeVisible();
  await page.getByRole("link", { name: /Học tiếp/ }).click();
  await expect(page.getByText(/Câu 2\/20/)).toBeVisible();
});

test("nút Phụ huynh mở khu thông tin cho phụ huynh", async ({ page }) => {
  await page.goto("/");
  if (isDesktop(page)) {
    await page.getByRole("button", { name: "Dành cho phụ huynh" }).click();
  } else {
    await page.locator("summary", { hasText: "Dành cho phụ huynh" }).click();
  }
  await expect(page.getByText(/không liên kết với\s+IOE/)).toBeVisible();
});
