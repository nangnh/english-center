import { test, expect } from "@playwright/test";
import { mockSpeech, answerCurrent } from "./helpers";
import questions from "../../src/data/questions.json";
import { pickQuickMixed, type PickableQuestion } from "../../src/lib/quickPick";

type Q = (typeof questions)[number];

// Dùng đúng hàm chọn câu của app để biết câu đầu của quick-<topic>.
function firstQuickQuestion(topic: string): Q {
  const pool = (questions as Q[]).filter((q) => q.topic === topic);
  const ids = pickQuickMixed(pool as PickableQuestion[], 5, `quick-${topic}`);
  return (questions as Q[]).find((q) => q.id === ids[0])!;
}

test.beforeEach(async ({ page }) => {
  await mockSpeech(page, true);
});

test("có nút bật/tắt âm thanh và đổi được trạng thái", async ({ page }) => {
  await page.goto("/play/?round=round-1");
  const toggle = page.getByRole("button", { name: /âm thanh/i });
  await expect(toggle).toBeVisible();
  const before = await toggle.getAttribute("aria-pressed");
  await toggle.click();
  const after = await toggle.getAttribute("aria-pressed");
  expect(after).not.toBe(before);
});

test("trả lời đúng hiện hiệu ứng tung hoa", async ({ page }) => {
  // Tìm một chủ đề mà câu đầu quick có đáp án xác định để trả lời đúng
  // (choice: bấm đáp án; spell-fill: gõ đúng chữ còn thiếu).
  const topics = [
    "alphabet", "colors", "animals", "family", "school-things", "numbers", "food",
  ];
  let chosen: { topic: string; q: Q } | null = null;
  for (const t of topics) {
    const q = firstQuickQuestion(t);
    if (q.kind === "choice" || q.kind === "spell-fill") {
      chosen = { topic: t, q };
      break;
    }
  }
  expect(chosen, "cần một chủ đề có câu đầu dạng choice hoặc spell-fill").not.toBeNull();

  const { topic, q } = chosen!;
  await page.goto(`/play/?round=quick-${topic}`);

  if (q.kind === "choice") {
    const correct = q.options!.find((o) => o.id === q.correctOptionId)!;
    await page.getByRole("button", { name: correct.textEn, exact: true }).click();
  } else {
    // Ô nhập theo thứ tự vị trí khuyết tăng dần.
    const answer = q.answerEn!;
    const blanks = [...q.blankIndexes!].sort((a, b) => a - b);
    const inputs = page
      .getByRole("group", { name: "Các chữ cái của từ" })
      .getByRole("textbox");
    for (let k = 0; k < blanks.length; k += 1) {
      await inputs.nth(k).fill(answer[blanks[k]]);
    }
  }
  await page.getByRole("button", { name: "Kiểm tra" }).click();

  // Hiệu ứng tung hoa xuất hiện (overlay testid=confetti) và phản hồi đúng.
  await expect(page.getByTestId("confetti")).toBeVisible();
  await expect(page.getByText(/Tuyệt vời/)).toBeVisible();
});

test("câu nhập chữ tự động focus vào ô nhập (fill hoặc spell-fill)", async ({
  page,
}) => {
  await page.goto("/play/?round=round-1");

  let focusedOk = false;
  for (let i = 0; i < 20; i += 1) {
    const fillInput = page.getByLabel(/Ô nhập từ tiếng Anh/);
    const spellGroup = page.getByRole("group", { name: "Các chữ cái của từ" });

    if (await fillInput.isVisible().catch(() => false)) {
      await expect(fillInput).toBeFocused();
      focusedOk = true;
      break;
    }
    if (await spellGroup.isVisible().catch(() => false)) {
      // Ô chữ cái đầu tiên được focus tự động.
      const firstBox = spellGroup.getByRole("textbox").first();
      await expect(firstBox).toBeFocused();
      focusedOk = true;
      break;
    }

    // Không phải dạng nhập: trả lời (kể cả làm lại) rồi sang câu kế.
    await answerCurrent(page);
    await page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ }).click();
  }

  expect(focusedOk).toBe(true);
});

test("sai lần 1: mời thử lại, chưa lộ đáp án; thử lại đúng được đủ 10 điểm", async ({
  page,
}) => {
  const topics = [
    "alphabet", "colors", "animals", "family", "school-things", "numbers", "food",
  ];
  let chosen: { topic: string; q: Q } | null = null;
  for (const t of topics) {
    const q = firstQuickQuestion(t);
    if (q.kind === "choice" || q.kind === "picture-choice") {
      chosen = { topic: t, q };
      break;
    }
  }
  expect(chosen, "cần một chủ đề có câu đầu dạng choice/picture-choice").not.toBeNull();
  const { topic, q } = chosen!;
  type Opt = { id: string; textEn?: string; alt?: string };
  const opts = q.options as Opt[];
  const label = (o: Opt) => (q.kind === "picture-choice" ? o.alt! : o.textEn!);
  const correct = opts.find((o) => o.id === q.correctOptionId)!;
  const wrong = opts.find((o) => o.id !== q.correctOptionId)!;

  await page.goto(`/play/?round=quick-${topic}`);
  await page.getByRole("button", { name: label(wrong), exact: true }).click();
  await page.getByRole("button", { name: "Kiểm tra" }).click();

  await expect(page.getByText("Chưa đúng, bé thử lại nhé!")).toBeVisible();
  await expect(page.getByRole("button", { name: /Tiếp theo/ })).toHaveCount(0);
  await expect(page.getByText(/Tuyệt vời/)).toHaveCount(0);

  await page.getByRole("button", { name: /Thử lại/ }).click();
  await page.getByRole("button", { name: label(correct), exact: true }).click();
  await page.getByRole("button", { name: "Kiểm tra" }).click();

  await expect(page.getByText(/Tuyệt vời/)).toBeVisible();
  await expect(page.getByText("⭐ 10")).toBeVisible();
});
