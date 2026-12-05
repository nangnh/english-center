import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Câu sentence-builder trong dữ liệu bài học (đọc từ file nguồn, không đoán).
export interface SentenceBuilderData {
  id: string;
  kind: "sentence-builder";
  words: string[];
  endPunctuation: string;
  nonsenseOrders?: string[][];
}

let sbCache: SentenceBuilderData[] | null = null;
export function sentenceBuilderQuestions(): SentenceBuilderData[] {
  if (!sbCache) {
    const all: { kind: string }[] = JSON.parse(
      readFileSync(join(process.cwd(), "src/data/lesson-questions.json"), "utf8")
    );
    sbCache = all.filter((q) => q.kind === "sentence-builder") as SentenceBuilderData[];
  }
  return sbCache;
}

const sortedKey = (words: string[]) => [...words].sort().join("\u0001");

// Chữ trên các thẻ trong kho từ (aria-label "Add word <chữ>", "<chữ>, used" hoặc "<chữ>" khi khóa).
export async function wordBankTexts(page: Page): Promise<string[]> {
  const labels = await page
    .getByRole("list", { name: "Word bank" })
    .getByRole("button")
    .evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
  return labels.map((l) => l.replace(/^Add word /, "").replace(/, used$/, ""));
}

// Tìm câu sb đang hiện bằng cách so bộ chữ trên thẻ với dữ liệu.
export async function currentSentenceQuestion(page: Page): Promise<SentenceBuilderData> {
  const key = sortedKey(await wordBankTexts(page));
  const matches = sentenceBuilderQuestions().filter((q) => sortedKey(q.words) === key);
  if (matches.length !== 1) {
    throw new Error(`Không xác định được câu sentence-builder (khớp ${matches.length})`);
  }
  return matches[0];
}

// Xóa khay rồi bấm thẻ theo thứ tự chữ cho trước (mỗi chữ: thẻ khả dụng đầu tiên).
export async function buildSentenceByTap(page: Page, words: string[]) {
  const tray = page.getByRole("list", { name: "Your sentence" });
  const removes = tray.getByRole("button", { name: /^Remove word / });
  while ((await removes.count()) > 0) await removes.first().click();
  const bank = page.getByRole("list", { name: "Word bank" });
  for (const w of words) {
    await bank.locator(`button[aria-label="Add word ${w}"]:not([disabled])`).first().click();
  }
}

// Mock speechSynthesis để e2e không phụ thuộc TTS thật.
// Mặc định: có giọng tiếng Anh (phát "thành công" nhưng không kêu).
// Dùng Object.defineProperty: gán thẳng `window.speechSynthesis = …` không thay được
// thuộc tính này trong Chromium (CR-06, xem sounds-helpers.ts).
export async function mockSpeech(page: Page, hasEnglish = true) {
  await page.addInitScript((has: boolean) => {
    const voices = has ? [{ lang: "en-US", name: "Mock EN" }] : [{ lang: "vi-VN", name: "VN" }];
    const synth = {
      __mock: true,
      getVoices: () => voices,
      cancel: () => {},
      speak: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      onvoiceschanged: null,
    };
    function Utterance(this: Record<string, unknown>, text: string) {
      this.text = text;
      this.lang = "";
      this.rate = 1;
    }
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: Utterance, configurable: true });
  }, hasEnglish);
}
/** Mock của mockSpeech đã thật sự thay window.speechSynthesis (gọi sau page.goto). */
export const speechIsMocked = (page: Page) =>
  page.evaluate(() => (window.speechSynthesis as unknown as { __mock?: unknown } | undefined)?.__mock === true);

// Trả lời tuần tự tất cả câu trong một lượt bằng cách luôn chọn
// lựa chọn/ô đầu tiên khả dụng, rồi Kiểm tra -> Tiếp theo.
// winAll=true cố gắng chọn đáp án đúng khi biết (không áp dụng ở đây).
export async function answerAllQuestions(page: Page, count: number) {
  for (let i = 0; i < count; i += 1) {
    await answerCurrent(page);
    // Nút chuyển: "Tiếp theo →" hoặc "Xem kết quả"
    const next = page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ });
    await next.click();
  }
}

// Trả lời câu hiện tại rồi bấm Kiểm tra. Nếu sai lần 1 (hiện nút "Thử lại"),
// bấm Thử lại và trả lời lần 2 để câu được chấm (có nút Tiếp theo).
export async function answerCurrent(page: Page) {
  await fillCurrent(page);
  await clickCheck(page);
  const retry = page.getByRole("button", { name: /Thử lại/ });
  if (await retry.isVisible().catch(() => false)) {
    await retry.click();
    await fillCurrent(page);
    await clickCheck(page);
  }
}

// Điền/chọn đáp án cho câu hiện tại (chưa bấm Kiểm tra).
async function fillCurrent(page: Page) {
  // sentence-builder? có kho "Word bank": xếp đúng thứ tự theo dữ liệu bằng cách bấm thẻ.
  const wordBank = page.getByRole("list", { name: "Word bank" });
  if (await wordBank.isVisible().catch(() => false)) {
    const q = await currentSentenceQuestion(page);
    await buildSentenceByTap(page, q.words);
    return;
  }

  // fill?
  const fillInput = page.getByLabel(/Ô nhập từ tiếng Anh/);
  if (await fillInput.isVisible().catch(() => false)) {
    await fillInput.fill("test");
    return;
  }

  // spell-fill? có nhóm "Các chữ cái của từ" với ô input chữ cái.
  const spellGroup = page.getByRole("group", { name: "Các chữ cái của từ" });
  if (await spellGroup.isVisible().catch(() => false)) {
    const inputs = spellGroup.getByRole("textbox");
    const n = await inputs.count();
    for (let k = 0; k < n; k += 1) await inputs.nth(k).fill("a");
    return;
  }

  // listen-spell? có nhóm ô "Từ cần ghép, N chữ" và kho hạt "Chữ cái để chọn".
  // Bấm lần lượt hạt khả dụng (mỗi lần bấm điền ô đang chọn rồi sang ô trống kế tiếp)
  // cho tới khi đủ ô; hạt bị khóa khi đã dùng hoặc khi hết ô trống.
  const lsGroup = page.getByRole("group", { name: /^Từ cần ghép, \d+ chữ$/ });
  if (await lsGroup.isVisible().catch(() => false)) {
    const pool = page.getByRole("list", { name: "Chữ cái để chọn" });
    const n = await pool.getByRole("button").count();
    for (let k = 0; k < n; k += 1) {
      const enabled = pool.locator("button:not([disabled])");
      if ((await enabled.count()) === 0) break;
      await enabled.first().click();
    }
    return;
  }

  // unscramble? có danh sách "Chữ cái để chọn".
  const tileList = page.getByRole("list", { name: "Chữ cái để chọn" });
  if (await tileList.isVisible().catch(() => false)) {
    const tiles = tileList.getByRole("button");
    const n = await tiles.count();
    // Chọn lần lượt các ô khả dụng cho tới khi hết.
    for (let k = 0; k < n; k += 1) {
      const enabled = tileList.getByRole("button").and(
        page.locator("button:not([disabled])")
      );
      const first = enabled.first();
      if (await first.isVisible().catch(() => false)) {
        await first.click();
      }
    }
    return;
  }

  // matching? có hai cột; nối 3 cặp bằng cách bấm trái rồi phải.
  const leftList = page.getByRole("list", { name: "Từ tiếng Anh" });
  if (await leftList.isVisible().catch(() => false)) {
    const lefts = leftList.getByRole("button");
    const rights = page
      .getByRole("list", { name: "Nghĩa tiếng Việt" })
      .getByRole("button");
    const n = await lefts.count();
    for (let k = 0; k < n; k += 1) {
      await lefts.nth(k).click();
      await rights.nth(k).click();
    }
    return;
  }

  // choice / picture / listening: chọn nút khả dụng đầu tiên trong danh sách.
  const firstOption = page.locator('ul[role="list"] button:not([disabled])').first();
  await firstOption.click();
}

async function clickCheck(page: Page) {
  const check = page.getByRole("button", { name: "Kiểm tra" });
  await check.click();
}
