import { test, expect, type Page } from "@playwright/test";
import {
  FB,
  PHONICS_KEY,
  PROGRESS_KEY,
  SAMPLE_PROGRESS,
  SETS,
  answerItem,
  chooseAndCheck,
  correctIndex,
  expectMeet,
  expectMeetHighlights,
  expectNoVietnameseInLearning,
  expectResult,
  feedbackStatus,
  getItem,
  goNext,
  labelOf,
  leaveMeet,
  lessonUrl,
  mockSpeech,
  newBest,
  openSounds,
  queueOf,
  recordMediaPlays,
  restartButton,
  resultRegion,
  setItem,
  setOf,
  soundsUrl,
  tabTo,
  tileButtons,
  tiles,
  title,
  type InputMode,
  type PhonicsSetJson,
} from "./sounds-helpers";

// T-17 — Luyện âm, hành trình chính (REQ-1, REQ-5, REQ-6, REQ-7, REQ-11, REQ-12):
// - lối vào từ thẻ bài của cả 16 bài: link /sounds/?unit=N, nhãn chữ không gạch chéo (U5 "qu");
// - đủ 3 bước Meet → Find → Odd one out → kết quả ở lesson-02, 06, 11, 13, 14;
// - sai lần 1 thử lại không lộ đáp án; đúng lần 2 đủ điểm; sai lần 2 thấy ✓ + giải thích;
// - lưu khóa english-garden:phonics:v1 (S-1 = b), progress:v1 không đổi, nút xóa ở /progress xóa khóa;
// - làm trọn một bài chỉ bằng bàn phím (focus nhìn thấy); giảm chuyển động.
// Đáp án đọc từ src/data/phonics.json.

test.beforeEach(async ({ page }) => {
  await mockSpeech(page);
  await recordMediaPlays(page);
});

const luyenAmLink = (page: Page) => page.getByRole("link", { name: /Luyện âm/ });

test.describe("lối vào từ thẻ bài", () => {
  for (const set of SETS) {
    test(`${set.lessonId}: nút Luyện âm vào /sounds/?unit=${set.unit}, nhãn "${labelOf(set)}"`, async ({ page }) => {
      const label = labelOf(set);
      if (set.unit === 5) expect(label, "U5 là qu (C-2)").toBe("qu");
      await page.goto(lessonUrl(set.unit));
      const link = luyenAmLink(page);
      await expect(link).toHaveCount(1);
      await expect(link).toHaveAttribute("href", soundsUrl(set.unit));
      await expect(link).toHaveAccessibleName(`Luyện âm ${label}`);
      const text = (await link.innerText()).replace(/\s+/g, " ").trim();
      expect(text).toMatch(new RegExp(`Luyện âm ${label}$`));
      expect(text, "không gạch chéo").not.toContain("/");
      // Chip âm trên thẻ bài (C-14): cùng nhãn, không gạch chéo.
      const chip = page.locator(`span[aria-label="Sound ${label}"]`);
      await expect(chip).toHaveText(label);
      await link.click();
      await expect(page).toHaveURL(new RegExp(`/sounds/\\?unit=${set.unit}$`));
      await expectMeet(page, set);
      await expect(title(page)).toHaveText(`Sound ${label}`);
    });
  }

  test("unit không có bộ âm: thông báo tiếng Việt và link về Bài học", async ({ page }) => {
    await page.goto("/sounds/?unit=99");
    await expect(
      page.getByRole("alert").filter({ hasText: "Không tìm thấy bài luyện âm này. Bé chọn một bài học nhé." })
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /Về bài học/ })).toHaveAttribute("href", "/lessons/");
  });
});

/** Đi hết một lượt: câu đầu theo `firstPlan`, các câu còn lại đúng ngay. Trả số câu đúng. */
async function playThrough(
  page: Page,
  set: PhonicsSetJson,
  plans: Partial<Record<number, "correct" | "retry" | "wrong">> = {},
  mode: InputMode = "pointer"
): Promise<number> {
  const queue = queueOf(set);
  await leaveMeet(page, mode);
  let correct = 0;
  for (let i = 0; i < queue.length; i += 1) {
    const plan = plans[i] ?? "correct";
    await answerItem(page, queue[i], plan, { mode });
    await expectNoVietnameseInLearning(page);
    if (plan !== "wrong") correct += 1;
    await goNext(page, i === queue.length - 1, mode);
  }
  return correct;
}

const SAMPLE_LESSONS = ["lesson-02", "lesson-06", "lesson-11", "lesson-13", "lesson-14"];

test.describe("đủ 3 bước và kết quả", () => {
  for (const lessonId of SAMPLE_LESSONS) {
    test(`${lessonId}: Meet → Find → Odd one out → kết quả, lưu khóa riêng`, async ({ page }) => {
      const set = setOf(lessonId);
      const queue = queueOf(set);
      expect(queue.some((q) => q.step === "find") && queue.some((q) => q.step === "odd")).toBe(true);
      await page.goto("/");
      await setItem(page, PROGRESS_KEY, SAMPLE_PROGRESS);
      await openSounds(page, set);
      const progressBefore = await getItem(page, PROGRESS_KEY);
      expect(progressBefore).not.toBeNull();
      expect(await getItem(page, PHONICS_KEY)).toBeNull();

      await expectMeetHighlights(page, set);
      await expectNoVietnameseInLearning(page);

      // Câu đầu (Find): sai lần 1 rồi đúng lần 2; câu Odd đầu: đúng ngay → đủ điểm.
      const firstOdd = queue.findIndex((q) => q.step === "odd");
      const correct = await playThrough(page, set, { 0: "retry", [firstOdd]: "correct" });
      expect(correct).toBe(queue.length);
      const { stars, total } = await expectResult(page, set, queue.length);
      expect(stars).toBe(3);
      await expect(newBest(page)).toBeVisible();

      const saved = JSON.parse((await getItem(page, PHONICS_KEY)) ?? "null");
      expect(saved).toMatchObject({
        schemaVersion: 1,
        best: { [lessonId]: { stars: 3, correct: total, total } },
      });
      expect(Object.keys(saved.best)).toEqual([lessonId]);
      expect(await getItem(page, PROGRESS_KEY), "progress:v1 không đổi").toBe(progressBefore);

      // Về bài học: nút Luyện âm hiện sao tốt nhất.
      await resultRegion(page).getByRole("link", { name: "Về bài học" }).click();
      await expect(page).toHaveURL(new RegExp(`/lessons/\\?unit=${set.unit}$`));
      await expect(luyenAmLink(page).locator('[aria-label="Tốt nhất: 3/3 sao"]')).toBeVisible();
      expect(await getItem(page, PROGRESS_KEY)).toBe(progressBefore);
    });
  }
});

test("lesson-06: sai lần 2 lộ ✓ + giải thích, sao giảm; kết quả tốt nhất chỉ khi tốt hơn", async ({ page }) => {
  const set = setOf("lesson-06");
  const queue = queueOf(set);
  await openSounds(page, set);

  // Lượt 1: sai cả 2 lần ở câu Find đầu và câu Odd đầu.
  const firstOdd = queue.findIndex((q) => q.step === "odd");
  const c1 = await playThrough(page, set, { 0: "wrong", [firstOdd]: "wrong" });
  expect(c1).toBe(queue.length - 2);
  const r1 = await expectResult(page, set, c1);
  await expect(newBest(page)).toBeVisible();
  let saved = JSON.parse((await getItem(page, PHONICS_KEY))!);
  expect(saved.best["lesson-06"]).toMatchObject({ stars: r1.stars, correct: c1, total: queue.length });

  // Lượt 2: đúng hết → tốt hơn → "Kết quả tốt nhất mới!".
  await restartButton(page).click();
  await expectMeet(page, set);
  const c2 = await playThrough(page, set);
  await expectResult(page, set, c2);
  await expect(newBest(page)).toBeVisible();
  saved = JSON.parse((await getItem(page, PHONICS_KEY))!);
  expect(saved.best["lesson-06"]).toMatchObject({ stars: 3, correct: queue.length });
  const best = JSON.stringify(saved);

  // Lượt 3: kém hơn → không hiện, không ghi đè.
  await restartButton(page).click();
  const c3 = await playThrough(page, set, { 1: "wrong" });
  await expectResult(page, set, c3);
  await expect(newBest(page)).toHaveCount(0);
  expect(await getItem(page, PHONICS_KEY)).toBe(best);
});

test("sai lần 2: phản hồi tiếng Việt, đáp án ✓ và giải thích tiếng Anh từ dữ liệu", async ({ page }) => {
  const set = setOf("lesson-14");
  const [item] = queueOf(set);
  await openSounds(page, set);
  await leaveMeet(page);
  await answerItem(page, item, "wrong");
  await expect(feedbackStatus(page)).toContainText(FB.wrong);
  await expect(feedbackStatus(page)).toContainText(item.explanationEn);
  // Đã chấm thì khóa: bấm tranh khác không đổi lựa chọn.
  await tileButtons(page).nth(correctIndex(item)).dispatchEvent("click");
  await expect(tileButtons(page).nth(correctIndex(item))).toHaveAttribute("aria-disabled", "true");
  await expect(feedbackStatus(page)).toContainText(FB.wrong);
});

test("lesson-02: làm trọn bài chỉ bằng bàn phím, focus nhìn thấy", async ({ page }) => {
  const set = setOf("lesson-02");
  await openSounds(page, set);
  const queue = queueOf(set);
  const correct = await playThrough(page, set, { 0: "retry", 2: "wrong" }, "keyboard");
  expect(correct).toBe(queue.length - 1);
  await expectResult(page, set, correct);
  // Sang màn kết quả: focus về tiêu đề, Tab tới "Làm lại" được.
  await expect(resultRegion(page).getByRole("heading", { level: 2 })).toBeFocused();
  await tabTo(page, restartButton(page));
  await page.keyboard.press("Enter");
  await expectMeet(page, set);
  expect(JSON.parse((await getItem(page, PHONICS_KEY))!).best["lesson-02"].correct).toBe(correct);
});

test.describe("giảm chuyển động", () => {
  test("reduce: không rung tranh sai, sao không nảy", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const set = setOf("lesson-11");
    const queue = queueOf(set);
    await openSounds(page, set);
    await leaveMeet(page);
    await answerItem(page, queue[0], "retry", {
      onRetry: async () => {
        await expect(tiles(page).locator(".eg-game-shake")).toHaveCount(0);
        await expect(page.locator(".eg-game-shake")).toHaveCount(0);
      },
    });
    await goNext(page, false);
    for (let i = 1; i < queue.length; i += 1) {
      await answerItem(page, queue[i], "correct");
      await goNext(page, i === queue.length - 1);
    }
    await expectResult(page, set, queue.length);
    await expect(page.locator(".eg-game-burst")).toHaveCount(0);
  });

  test("không giảm: tranh sai rung, sao nảy (đối chứng)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const set = setOf("lesson-11");
    const queue = queueOf(set);
    await openSounds(page, set);
    await leaveMeet(page);
    await answerItem(page, queue[0], "retry", {
      onRetry: async () => {
        await expect(tiles(page).and(page.locator(".eg-game-shake"))).toHaveCount(1);
      },
    });
    await goNext(page, false);
    for (let i = 1; i < queue.length; i += 1) {
      await chooseAndCheck(page, correctIndex(queue[i]));
      await goNext(page, i === queue.length - 1);
    }
    await expectResult(page, set, queue.length);
    await expect(page.locator(".eg-game-burst")).toHaveCount(3);
  });
});

test("nút xóa dữ liệu ở /progress xóa cả khóa phonics", async ({ page }) => {
  const set = setOf("lesson-13");
  await openSounds(page, set);
  await playThrough(page, set);
  await expectResult(page, set, queueOf(set).length);
  expect(await getItem(page, PHONICS_KEY)).not.toBeNull();
  await page.goto("/progress");
  await page.getByRole("button", { name: /Xóa dữ liệu…/ }).click();
  await page.getByRole("button", { name: /Bấm lần nữa để xác nhận/ }).click();
  await expect(page.getByRole("button", { name: /Xóa dữ liệu…/ })).toBeVisible();
  await expect.poll(() => getItem(page, PHONICS_KEY)).toBeNull();
  // Thẻ bài không còn sao Luyện âm.
  await page.goto(lessonUrl(set.unit));
  await expect(luyenAmLink(page)).toBeVisible();
  await expect(luyenAmLink(page).locator('[aria-label^="Tốt nhất"]')).toHaveCount(0);
});
