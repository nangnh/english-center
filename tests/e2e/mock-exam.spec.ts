import { test, expect } from "@playwright/test";
import { mockSpeech } from "./helpers";

const STORAGE_KEY = "english-garden:mock-exam:v1";

test.describe("Đề thi thử", () => {
  test.beforeEach(async ({ page }) => {
    await mockSpeech(page, true);
  });

  test("trang chủ -> Đề thi thử -> làm câu bằng bàn phím ở 360px -> Nộp bài -> kết quả", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/");
    await page.getByRole("link", { name: /Đề thi thử/ }).click();
    await expect(page).toHaveURL(/\/mock-exam\/?$/);
    await expect(page.getByText(/Câu 1 \/ 20/)).toBeVisible();
    await expect(page.getByRole("timer")).toBeVisible();
    // TD-12: nút loa ở header đề thi thử.
    await expect(page.getByRole("banner").getByRole("button", { name: /(Tắt|Bật) âm thanh/ })).toBeVisible();

    // Không tràn ngang ở 360px.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);

    // Đề xáo ngẫu nhiên: duyệt hàng chấm câu bằng bàn phím tới câu dạng chọn (bỏ nối cặp vì cần ghép đủ),
    // làm tối đa 2 câu bằng Enter rồi chốt bằng bàn phím.
    const commit = page.getByRole("button", { name: /Chốt đáp án|Đổi đáp án/ });
    const choice = page
      .locator("main ul[role='list']:not([aria-label='Từ tiếng Anh']):not([aria-label='Nghĩa tiếng Việt']):not([aria-label='Pictures']) button[aria-pressed]")
      .first();
    const dots = page.getByRole("navigation", { name: "Danh sách câu hỏi" }).getByRole("button");
    const unanswered = page.getByRole("navigation", { name: "Danh sách câu hỏi" }).getByRole("button", { name: /chưa làm/ });
    let answered = 0;
    for (let i = 0; i < 2; i += 1) {
      const total = await dots.count();
      let found = false;
      for (let n = 0; n < total && !found; n += 1) {
        if (await choice.isVisible().catch(() => false)) {
          found = true;
          break;
        }
        const next = unanswered.nth(n);
        if (!(await next.isVisible().catch(() => false))) continue;
        await next.focus();
        await page.keyboard.press("Enter");
        if (await choice.isVisible().catch(() => false)) found = true;
      }
      if (!found) break;
      await choice.focus();
      await page.keyboard.press("Enter");
      await expect(choice).toHaveAttribute("aria-pressed", "true");
      await commit.focus();
      await expect(commit).toBeEnabled();
      await page.keyboard.press("Enter");
      answered += 1;
      await expect(page.getByText(new RegExp(`Đã làm ${answered}/20 câu`))).toBeVisible();
    }
    expect(answered).toBeGreaterThan(0);

    await page.getByRole("button", { name: /Nộp bài ▷/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(page.getByRole("button", { name: "Làm tiếp" })).toBeFocused();
    // Esc đóng và trả focus về nút Nộp bài.
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: /Nộp bài ▷/ })).toBeFocused();
    await page.getByRole("button", { name: /Nộp bài ▷/ }).click();
    const confirmBtn = dialog.getByRole("button", { name: "Nộp bài", exact: true });
    expect((await confirmBtn.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await confirmBtn.click();

    await expect(page.getByText("Đã nộp bài")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Kết quả của bé/ })).toBeVisible();
    await expect(page.getByText(/chỉ lưu trên thiết bị/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Làm lại/ })).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/xếp hạng|toàn quốc/i);

    const stored = await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY);
    expect(stored).not.toBeNull();
    expect(JSON.parse(stored as string).best[0].submitReason).toBe("manual");
  });

  test("hết giờ 15 phút -> tự nộp và hiện kết quả", async ({ page }) => {
    await page.clock.install();
    await page.goto("/mock-exam/");
    await expect(page.getByText(/Câu 1 \/ 20/)).toBeVisible();
    await expect(page.getByText("15:00")).toBeVisible();

    await page.clock.runFor(14 * 60 * 1000 + 30 * 1000);
    await expect(page.getByText("Sắp hết giờ")).toBeVisible();

    await page.clock.runFor(31 * 1000);
    await expect(page.getByText("Hết giờ làm bài")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Kết quả của bé/ })).toBeVisible();
    await expect(page.getByText(/chỉ lưu trên thiết bị/i)).toBeVisible();

    const stored = await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY);
    expect(JSON.parse(stored as string).best[0].submitReason).toBe("timeout");
  });
});

// TD-16: màn kết quả phát lời khen (mp3 tạo sẵn), chỉ khi nút loa đang bật.
test.describe("lời khen ở kết quả đề thi thử", () => {
  const NICE_TRY_MP3 = "/audio/aea407ade3744a94.mp3"; // "Nice try! Let's practice more." trong manifest

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
      Object.defineProperty(window, "SpeechSynthesisUtterance", { value: undefined, configurable: true });
      const w = window as unknown as { __plays: string[] };
      w.__plays = [];
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        w.__plays.push(new URL(this.currentSrc || this.src, location.href).pathname);
        setTimeout(() => this.dispatchEvent(new Event("ended")), 20);
        return Promise.resolve();
      };
      HTMLMediaElement.prototype.pause = function () {};
    });
  });

  const plays = (page: import("@playwright/test").Page) =>
    page.evaluate(() => (window as unknown as { __plays: string[] }).__plays);

  async function submitEmpty(page: import("@playwright/test").Page) {
    await page.getByRole("button", { name: /Nộp bài ▷/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Nộp bài", exact: true }).click();
    await expect(page.getByText("Đã nộp bài")).toBeVisible();
  }

  test("nộp bài trống: hiện và phát đúng 'Nice try! Let's practice more.'", async ({ page }) => {
    await page.goto("/mock-exam/");
    await expect(page.getByText(/Câu 1 \/ 20/)).toBeVisible();
    await submitEmpty(page);
    await expect(page.getByRole("heading", { name: "Nice try! Let's practice more." })).toBeVisible();
    await expect.poll(() => plays(page)).toContain(NICE_TRY_MP3);
  });

  test("tắt loa trước khi nộp: không phát", async ({ page }) => {
    await page.goto("/mock-exam/");
    await expect(page.getByText(/Câu 1 \/ 20/)).toBeVisible();
    await page.getByRole("banner").getByRole("button", { name: "Tắt âm thanh" }).click();
    await submitEmpty(page);
    await page.waitForTimeout(500);
    expect(await plays(page)).not.toContain(NICE_TRY_MP3);
  });
});
