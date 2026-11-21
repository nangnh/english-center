import type { Page } from "@playwright/test";

// Mock speechSynthesis để e2e không phụ thuộc TTS thật.
// Mặc định: có giọng tiếng Anh (phát "thành công" nhưng không kêu).
export async function mockSpeech(page: Page, hasEnglish = true) {
  await page.addInitScript((has: boolean) => {
    const voices = has ? [{ lang: "en-US", name: "Mock EN" }] : [{ lang: "vi-VN", name: "VN" }];
    // @ts-expect-error gán mock
    window.speechSynthesis = {
      getVoices: () => voices,
      cancel: () => {},
      speak: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      onvoiceschanged: null,
    };
    // @ts-expect-error gán mock
    window.SpeechSynthesisUtterance = function (text: string) {
      // @ts-expect-error this
      this.text = text;
      // @ts-expect-error this
      this.lang = "";
      // @ts-expect-error this
      this.rate = 1;
    };
  }, hasEnglish);
}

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
