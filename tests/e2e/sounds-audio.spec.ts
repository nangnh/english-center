import { test, expect, type Page } from "@playwright/test";
import {
  SETS,
  answerItem,
  audioAlert,
  clearPlays,
  collectErrors,
  expectResult,
  goNext,
  isBareSound,
  labelOf,
  leaveMeet,
  mockSpeech,
  mp3Of,
  openSounds,
  plays,
  queueOf,
  recordMediaPlays,
  removeSpeech,
  setOf,
  soundCard,
  speechIsMocked,
  speechRecognitionUses,
  spoken,
  textOfMp3,
  tileSpeakers,
  tileWords,
  trackExternalRequests,
  trapSpeechRecognition,
  vocabularyOf,
  type PhonicsSetJson,
} from "./sounds-helpers";

// T-17 — Âm thanh Luyện âm theo MG-01 và C-1, C-12 (REQ-5, REQ-6, REQ-7):
// - loa phát mp3 đúng từ qua playText; có mp3 thì không gọi speechSynthesis.speak;
// - gỡ speechSynthesis: mp3 vẫn phát đúng từ;
// - chặn mp3 + gỡ speechSynthesis: thông báo tiếng Việt, chữ dưới tranh, chơi hết, không trừ điểm;
// - âm/chữ đứng riêng không bao giờ được phát (mp3 hay Web Speech);
// - không SpeechRecognition/micro, không request ngoài origin.

const meetSpeakers = (page: Page) => soundCard(page).locator(":scope > ul > li > button");
const chipSpeakers = (page: Page) => soundCard(page).locator(":scope > ul > li > button");

/** Bấm từng loa của Meet, kiểm mp3 đúng từ. */
async function playMeet(page: Page, set: PhonicsSetJson) {
  await expect(meetSpeakers(page)).toHaveCount(set.meet.length);
  for (let i = 0; i < set.meet.length; i += 1) {
    await clearPlays(page);
    await meetSpeakers(page).nth(i).click();
    await expect.poll(() => plays(page)).toEqual([mp3Of(set.meet[i].en)]);
  }
}

test.describe("có mp3", () => {
  test.beforeEach(async ({ page }) => {
    await mockSpeech(page);
    await recordMediaPlays(page);
    await trapSpeechRecognition(page);
  });

  test("lesson-05: loa Meet, chip từ mẫu và loa tranh phát mp3 đúng từ, không gọi speak()", async ({ page }) => {
    const errors = collectErrors(page);
    const set = setOf("lesson-05");
    await openSounds(page, set);
    expect(await speechIsMocked(page), "mock Web Speech phải được cài").toBe(true);
    // Không tự phát khi mở trang (P-5).
    await page.waitForTimeout(300);
    expect(await plays(page)).toEqual([]);
    await playMeet(page, set);
    await leaveMeet(page);
    expect(await plays(page), "không tự phát khi đổi bước").toEqual([mp3Of(set.meet.at(-1)!.en)]);
    const item = queueOf(set)[0];
    // Chip từ mẫu ở thẻ compact.
    await expect(chipSpeakers(page)).toHaveCount(set.meet.length);
    await clearPlays(page);
    await chipSpeakers(page).first().click();
    await expect.poll(() => plays(page)).toEqual([mp3Of(set.meet[0].en)]);
    // Loa của từng tranh.
    for (let i = 0; i < item.options.length; i += 1) {
      await clearPlays(page);
      await tileSpeakers(page).nth(i).click();
      await expect.poll(() => plays(page)).toEqual([mp3Of(item.options[i].en)]);
      // Nghe tranh không làm lộ chữ dưới tranh.
      await expect(tileWords(page)).toHaveCount(0);
    }
    expect(await spoken(page), "có mp3 thì không dùng Web Speech").toEqual([]);
    expect(await speechRecognitionUses(page)).toEqual({ recognition: 0, mic: 0 });
    await expect(audioAlert(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("16 bài: mọi lần phát là từ của bài, không bao giờ là âm/chữ đứng riêng", async ({ page }) => {
    test.setTimeout(240_000);
    for (const set of SETS) {
      const vocab = vocabularyOf(set);
      await openSounds(page, set);
      await clearPlays(page);
      const n = await meetSpeakers(page).count();
      for (let i = 0; i < n; i += 1) await meetSpeakers(page).nth(i).click();
      await leaveMeet(page);
      const queue = queueOf(set);
      for (let q = 0; q < queue.length; q += 1) {
        const k = await tileSpeakers(page).count();
        for (let i = 0; i < k; i += 1) await tileSpeakers(page).nth(i).click();
        await answerItem(page, queue[q], "correct");
        await goNext(page, q === queue.length - 1);
      }
      await expectResult(page, set, queue.length);
      const played = (await plays(page)).map((p) => {
        const t = textOfMp3(p);
        expect(t, `mp3 lạ ${p}`).not.toBeNull();
        return t!;
      });
      expect(played.length, `${set.lessonId}: có phát`).toBeGreaterThan(0);
      for (const t of played) {
        expect(vocab.has(t), `${set.lessonId}: "${t}" không thuộc từ của bài`).toBe(true);
        expect(isBareSound(t), `${set.lessonId}: phát âm đứng riêng "${t}"`).toBe(false);
        expect(t.toLowerCase()).not.toBe(labelOf(set));
        expect(t.toLowerCase()).not.toBe(set.sound.toLowerCase());
      }
    }
    expect(await spoken(page)).toEqual([]);
    expect(await speechRecognitionUses(page)).toEqual({ recognition: 0, mic: 0 });
  });
});

test("gỡ speechSynthesis: loa vẫn phát mp3 đúng từ, không thông báo lỗi", async ({ page }) => {
  await removeSpeech(page);
  await recordMediaPlays(page);
  const errors = collectErrors(page);
  const set = setOf("lesson-14");
  await openSounds(page, set);
  expect(await page.evaluate(() => typeof window.speechSynthesis)).toBe("undefined");
  await playMeet(page, set);
  await leaveMeet(page);
  const item = queueOf(set)[0];
  for (let i = 0; i < item.options.length; i += 1) {
    await clearPlays(page);
    await tileSpeakers(page).nth(i).click();
    await expect.poll(() => plays(page)).toEqual([mp3Of(item.options[i].en)]);
  }
  await expect(audioAlert(page)).toHaveCount(0);
  await expect(tileWords(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("chặn mp3, còn Web Speech: chỉ đọc từ của bài, không đọc âm/chữ đứng riêng", async ({ page }) => {
  await mockSpeech(page);
  await page.route("**/audio/*.mp3", (route) => route.abort());
  for (const lessonId of ["lesson-05", "lesson-06", "lesson-14", "lesson-15"]) {
    const set = setOf(lessonId);
    const vocab = vocabularyOf(set);
    await openSounds(page, set);
    expect(await speechIsMocked(page), "mock Web Speech phải được cài").toBe(true);
    await page.evaluate(() => {
      (window as unknown as { __spoken: string[] }).__spoken = [];
    });
    const n = await meetSpeakers(page).count();
    for (let i = 0; i < n; i += 1) {
      await meetSpeakers(page).nth(i).click();
      await expect.poll(async () => (await spoken(page)).length).toBe(i + 1);
    }
    await leaveMeet(page);
    const k = await tileSpeakers(page).count();
    for (let i = 0; i < k; i += 1) {
      await tileSpeakers(page).nth(i).click();
      await expect.poll(async () => (await spoken(page)).length).toBe(n + i + 1);
    }
    const said = await spoken(page);
    expect(said).toEqual([...set.meet.map((w) => w.en), ...queueOf(set)[0].options.map((o) => o.en)]);
    for (const t of said) {
      expect(vocab.has(t)).toBe(true);
      expect(isBareSound(t), `đọc âm đứng riêng "${t}"`).toBe(false);
    }
  }
});

test.describe("chặn mp3 và gỡ speechSynthesis", () => {
  test.beforeEach(async ({ page }) => {
    await removeSpeech(page);
    await page.route("**/audio/*.mp3", (route) => route.abort());
  });

  for (const lessonId of ["lesson-02", "lesson-13"]) {
    test(`${lessonId}: thông báo tiếng Việt, chữ dưới tranh, chơi hết, không trừ điểm`, async ({ page }) => {
      const errors = collectErrors(page);
      const set = setOf(lessonId);
      await openSounds(page, set);
      await expect(audioAlert(page)).toHaveCount(0);
      await meetSpeakers(page).first().click();
      await expect(audioAlert(page)).toBeVisible();
      // Chữ ở Meet vẫn hiện; loa khóa, có nhãn.
      for (const w of set.meet) await expect(soundCard(page)).toContainText(w.en);
      await expect(meetSpeakers(page).first()).toBeDisabled();
      await expect(meetSpeakers(page).first()).toHaveAccessibleName(`Không phát được âm thanh: ${set.meet[0].en}`);
      await leaveMeet(page);
      const queue = queueOf(set);
      for (let i = 0; i < queue.length; i += 1) {
        await expect(audioAlert(page)).toBeVisible();
        await expect(tileSpeakers(page).first()).toBeDisabled();
        // Câu đầu: sai lần 1 rồi đúng lần 2 vẫn đủ điểm.
        await answerItem(page, queue[i], i === 0 ? "retry" : "correct", { fallback: true });
        await goNext(page, i === queue.length - 1);
      }
      const { stars } = await expectResult(page, set, queue.length);
      expect(stars).toBe(3);
      expect(errors).toEqual([]);
    });
  }
});

test("không request ngoài origin, có tải mp3 cùng origin, không SpeechRecognition", async ({ page, baseURL }) => {
  await removeSpeech(page);
  await recordMediaPlays(page, { passthrough: true });
  await trapSpeechRecognition(page);
  const origin = new URL(baseURL!).origin;
  const external = trackExternalRequests(page, origin);
  const audioReqs: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "media" || /\.mp3(\?|$)/i.test(r.url())) audioReqs.push(r.url());
  });
  for (const lessonId of ["lesson-01", "lesson-09"]) {
    const set = setOf(lessonId);
    await openSounds(page, set);
    await meetSpeakers(page).first().click();
    await leaveMeet(page);
    const queue = queueOf(set);
    for (let i = 0; i < queue.length; i += 1) {
      await tileSpeakers(page).first().click();
      await answerItem(page, queue[i], "correct");
      await goNext(page, i === queue.length - 1);
    }
    await expectResult(page, set, queue.length);
  }
  expect(external, "request ngoài origin").toEqual([]);
  expect(audioReqs.length, "có tải mp3 cùng origin").toBeGreaterThan(0);
  for (const u of audioReqs) {
    expect(new URL(u).origin).toBe(origin);
    expect(isBareSound(textOfMp3(new URL(u).pathname) ?? "")).toBe(false);
  }
  expect(await speechRecognitionUses(page)).toEqual({ recognition: 0, mic: 0 });
});
