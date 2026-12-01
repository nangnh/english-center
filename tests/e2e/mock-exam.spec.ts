import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeText } from "../../src/lib/audio-key";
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
    // Đồng hồ chạy theo thời gian thật từ lúc mở đề; máy chậm (chạy song song) có thể đã
    // qua vài giây khi kiểm tra, nên chấp nhận 15:00 → 14:50.
    await expect(page.getByRole("timer").getByText(/^(15:00|14:5\d)$/)).toBeVisible();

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

  // Tự đọc câu hỏi một lần khi vào câu (cùng văn bản nút Nghe), phát mp3 theo MG-01.
  test("vào câu có nút Nghe: tự phát mp3 câu hỏi; tắt loa thì không phát", async ({ page }) => {
    const manifest: { byText: Record<string, string> } = JSON.parse(
      readFileSync(join(process.cwd(), "public/audio/manifest.json"), "utf8")
    );
    await page.goto("/mock-exam/");
    await expect(page.getByText(/Câu 1 \/ 20/)).toBeVisible();
    const dots = page.getByRole("navigation", { name: "Danh sách câu hỏi" }).getByRole("button");
    const listen = page.locator("section[aria-labelledby='mock-prompt']").getByRole("button", { name: /Nghe/ });
    let checked = 0;
    for (let i = 0; i < 20 && checked < 2; i++) {
      await dots.nth(i).click();
      await expect(page.getByText(new RegExp(`Câu ${i + 1} / 20`))).toBeVisible();
      if ((await listen.count()) === 0) continue;
      const text = (await page.locator("#mock-prompt + p").textContent())!.trim();
      const mp3 = manifest.byText[normalizeText(text)];
      expect(mp3, `manifest thiếu "${text}"`).toBeTruthy();
      await expect.poll(async () => (await plays(page)).at(-1)).toBe(mp3);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);

    await page.getByRole("banner").getByRole("button", { name: "Tắt âm thanh" }).click();
    const before = (await plays(page)).length;
    for (let i = 0; i < 20; i++) await dots.nth(i).click();
    await page.waitForTimeout(500);
    expect((await plays(page)).length).toBe(before);
  });

  // Câu nghe: tự phát speechTextEn LẦN ĐẦU vào câu; vào lại không tự phát (01/12/2026).
  test("câu nghe: tự phát lần đầu vào câu, vào lại không phát", async ({ page }) => {
    const manifest: { byText: Record<string, string> } = JSON.parse(
      readFileSync(join(process.cwd(), "public/audio/manifest.json"), "utf8")
    );
    const qs: { kind: string; speechTextEn?: string }[] = JSON.parse(
      readFileSync(join(process.cwd(), "src/data/lesson-questions.json"), "utf8")
    );
    const listeningMp3 = new Set(
      qs.filter((q) => q.kind === "listening-choice").map((q) => manifest.byText[normalizeText(q.speechTextEn!)])
    );
    // Đề xáo theo thời gian: thử vài mốc giờ cố định tới khi đề có câu nghe.
    const dots = page.getByRole("navigation", { name: "Danh sách câu hỏi" }).getByRole("button");
    const promptListen = page.locator("section[aria-labelledby='mock-prompt']").getByRole("button", { name: /Nghe/ });
    const anyListen = page.locator("main").getByRole("button", { name: /Nghe/ });
    let found = -1;
    for (let attempt = 0; attempt < 5 && found < 0; attempt++) {
      await page.clock.setFixedTime(new Date(2026, 11, 1, 9, attempt));
      await page.goto("/mock-exam/");
      await expect(page.getByText(/Câu 1 \/ 20/)).toBeVisible();
      for (let i = 0; i < 20; i++) {
        const before = (await plays(page)).length;
        await dots.nth(i).click();
        await expect(page.getByText(new RegExp(`Câu ${i + 1} / 20`))).toBeVisible();
        if ((await promptListen.count()) > 0 || (await anyListen.count()) === 0) continue;
        if (i === 0) {
          await expect.poll(async () => (await plays(page)).length).toBeGreaterThan(0);
        } else {
          await expect.poll(async () => (await plays(page)).length).toBe(before + 1);
        }
        expect(listeningMp3.has((await plays(page)).at(-1)!)).toBe(true);
        found = i;
        break;
      }
    }
    expect(found, "không tìm được đề có câu nghe").toBeGreaterThanOrEqual(0);
    // Sang câu khác rồi quay lại: câu nghe không tự phát lần nữa.
    const other = found === 0 ? 1 : 0;
    await dots.nth(other).click();
    await expect(page.getByText(new RegExp(`Câu ${other + 1} / 20`))).toBeVisible();
    await page.waitForTimeout(300);
    const before = (await plays(page)).length;
    await dots.nth(found).click();
    await expect(page.getByText(new RegExp(`Câu ${found + 1} / 20`))).toBeVisible();
    await page.waitForTimeout(500);
    expect((await plays(page)).length).toBe(before);
  });
});
