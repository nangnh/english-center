import { test, expect, type Locator } from "@playwright/test";
import { mockSpeech } from "./helpers";

// Chạy ở viewport 360px (điện thoại nhỏ) cho mọi project.
test.use({ viewport: { width: 360, height: 740 } });

test.beforeEach(async ({ page }) => {
  await mockSpeech(page, true);
});

async function expectTouchTarget(loc: Locator) {
  const box = await loc.boundingBox();
  expect(box, "phần tử phải hiển thị").not.toBeNull();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
}

test("trang chủ → Bài học → danh sách 4 thẻ bài", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Bài học/ }).first().click();
  await expect(page).toHaveURL(/\/lessons\/?$/);
  await expect(page.getByRole("heading", { name: "Bài học" })).toBeVisible();
  const cards = page.locator('a[href^="/lessons/?unit="]').filter({ hasText: /Unit \d/ });
  await expect(cards).toHaveCount(4);
  await expectTouchTarget(page.getByRole("link", { name: /Học bài tiếp theo/ }));
  // TD-11 (DA-002): thẻ chào, chip phonics và số từ mới theo thiết kế B.
  await expect(page.getByText("Vườn bài học Lớp 2")).toBeVisible();
  await expect(cards.first()).toContainText("/p/");
  await expect(cards.first()).toContainText("3 từ mới");
  // Tên bài không bị ngắt giữa chữ: mỗi từ nằm trọn trong thẻ.
  for (let i = 0; i < 4; i += 1) {
    const title = cards.nth(i).locator('span[lang="en"]').first();
    const fits = await title.evaluate((el) => el.scrollWidth <= el.clientWidth);
    expect(fits).toBe(true);
  }
  // Không tràn ngang ở 360px.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("Unit 1: thẻ từ, nút trước/sau, phím mũi tên, không có tiếng Việt", async ({ page }) => {
  await page.goto("/lessons/");
  await page.locator('a[href^="/lessons/?unit=1"]').filter({ hasText: /Unit 1/ }).first().click();
  await expect(page).toHaveURL(/unit=1/);

  const card = page.getByRole("region", { name: "Word card" });
  const img = card.getByRole("img");
  const word = card.locator("p").first();
  const prev = page.getByRole("button", { name: "Từ trước" });
  const next = page.getByRole("button", { name: "Từ sau" });
  const counter = page.getByText(/^\d+ \/ \d+$/);

  await expect(img).toBeVisible();
  await expect(img).toHaveAttribute("alt", /\S/);
  await expect(word).toHaveText(/^[A-Za-z' -]+$/);
  await expect(counter).toHaveText(/^1 \/ \d+$/);
  await expect(prev).toBeDisabled();
  await expectTouchTarget(prev);
  await expectTouchTarget(next);

  const first = await word.innerText();

  // Nút "sau" rồi "trước".
  await next.click();
  await expect(counter).toHaveText(/^2 \/ /);
  await expect(word).not.toHaveText(first);
  await prev.click();
  await expect(counter).toHaveText(/^1 \/ /);
  await expect(word).toHaveText(first);

  // Chỉ dùng bàn phím: mũi tên phải/trái.
  await page.keyboard.press("ArrowRight");
  await expect(counter).toHaveText(/^2 \/ /);
  await page.keyboard.press("ArrowRight");
  await expect(counter).toHaveText(/^3 \/ /);
  await page.keyboard.press("ArrowLeft");
  await expect(counter).toHaveText(/^2 \/ /);

  // Duyệt hết các thẻ: mỗi thẻ có tranh, từ tiếng Anh, không ký tự tiếng Việt.
  const total = Number((await counter.innerText()).split("/")[1]);
  expect(total).toBeGreaterThan(0);
  const vi = /[ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
  await page.keyboard.press("Home").catch(() => {});
  for (let i = 0; i < total + 2; i += 1) {
    if (await prev.isEnabled()) await prev.click();
  }
  await expect(counter).toHaveText(new RegExp(`^1 / ${total}$`));
  for (let i = 0; i < total; i += 1) {
    await expect(counter).toHaveText(`${i + 1} / ${total}`);
    await expect(img).toBeVisible();
    const text = await card.innerText();
    expect(text, `thẻ ${i + 1} có ký tự tiếng Việt`).not.toMatch(vi);
    const alt = (await img.getAttribute("alt")) ?? "";
    expect(alt).not.toMatch(vi);
    if (i < total - 1) await page.keyboard.press("ArrowRight");
  }
  await expect(next).toBeDisabled();
});

test("Unit 1: Luyện bài này → /play/?round=lesson-01 hiện câu đầu", async ({ page }) => {
  await page.goto("/lessons/?unit=1");
  const practice = page.getByRole("link", { name: /Luyện bài này/ });
  await expectTouchTarget(practice);
  await practice.click();
  await expect(page).toHaveURL(/\/play\/\?round=lesson-01$/);
  await expect(page.getByText(/Câu 1\/\d+/)).toBeVisible();
});

test("Unit 1: Luyện nhanh 5 câu → quick-lesson-01 (chỉ bàn phím)", async ({ page }) => {
  await page.goto("/lessons/?unit=1");
  const quick = page.getByRole("link", { name: /Luyện nhanh 5 câu/ });
  await expectTouchTarget(quick);
  // Đưa tiêu điểm vào liên kết bằng Tab rồi Enter.
  for (let i = 0; i < 20; i += 1) {
    if (await quick.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(quick).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/play\/\?round=quick-lesson-01$/);
  await expect(page.getByText(/Câu 1\/5/)).toBeVisible();
});

// TD-12: nút loa ở header trang bài học, dùng chung cài đặt âm thanh với màn làm bài.
test("header Bài học có nút loa; tắt ở đây thì màn làm bài cũng tắt", async ({ page }) => {
  await page.goto("/lessons/");
  const off = page.getByRole("button", { name: "Tắt âm thanh" });
  await expect(off).toBeVisible();
  await expectTouchTarget(off);
  await off.click();
  await expect(page.getByRole("button", { name: "Bật âm thanh" })).toHaveAttribute("aria-pressed", "false");
  await page.goto("/lessons/?unit=1");
  await expect(page.getByRole("button", { name: "Bật âm thanh" })).toBeVisible();
  await page.goto("/play/?round=lesson-01");
  await expect(page.getByRole("button", { name: "Bật âm thanh" })).toBeVisible();
});
