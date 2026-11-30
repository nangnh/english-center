import { test, expect, type Page } from "@playwright/test";

// Chống giọng đọc lạ (lỗi 29/11/2026): giả lập danh sách giọng của Chrome trên macOS,
// trong đó giọng vui "Albert" đứng đầu bảng chữ cái. App phải (1) ưu tiên mp3 tạo sẵn,
// và (2) khi buộc phải dùng Web Speech thì không bao giờ chọn giọng vui/giọng máy.
const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|fred|junior|ralph|zarvox|whisper|wobble|trinoids)\b/i;

async function fakeMacChromeVoices(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __speaks: { text: string; voice: string | null }[]; __plays: string[] };
    w.__speaks = [];
    w.__plays = [];
    const voices = [
      "Albert", "Bad News", "Bahh", "Bells", "Boing", "Bubbles", "Cellos", "Fred",
      "Junior", "Ralph", "Samantha", "Trinoids", "Whisper", "Wobble", "Zarvox",
      "Google US English",
    ].map((name) => ({ name, lang: "en-US", default: false, localService: name !== "Google US English", voiceURI: name }));
    const synth = {
      speaking: false, pending: false, paused: false,
      getVoices: () => voices,
      speak: (u: SpeechSynthesisUtterance) => {
        w.__speaks.push({ text: u.text, voice: u.voice ? u.voice.name : null });
        setTimeout(() => u.onend?.(new Event("end") as SpeechSynthesisEvent), 10);
      },
      cancel: () => {}, pause: () => {}, resume: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => true,
      onvoiceschanged: null,
    };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
    class FakeUtterance {
      text: string; lang = ""; rate = 1; pitch = 1; volume = 1;
      voice: SpeechSynthesisVoice | null = null;
      onend: ((e: Event) => void) | null = null; onerror: ((e: Event) => void) | null = null;
      constructor(text: string) { this.text = text; }
      addEventListener() {} removeEventListener() {}
    }
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: FakeUtterance, configurable: true });
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      w.__plays.push(new URL(this.currentSrc || this.src, location.href).pathname);
      setTimeout(() => this.dispatchEvent(new Event("playing")), 5);
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () {};
  });
}

async function openSingleQuestion(page: Page, roundId: string, qid: string) {
  await page.goto("/lessons/");
  await page.evaluate(
    ([rid, id]) => {
      const now = Date.now();
      localStorage.setItem(
        "english-garden:progress:v1",
        JSON.stringify({
          schemaVersion: 1,
          unlockedRoundIds: ["round-1"],
          bestByRound: {},
          attempts: [{
            id: "e2e-voice", mode: "round", roundId: rid, questionIds: [id],
            answersById: {}, evaluationsById: {}, currentIndex: 0,
            startedAtMs: now, deadlineMs: now + 30 * 60 * 1000, status: "playing", audioFallbackIds: [],
          }],
          activeAttemptId: "e2e-voice",
        })
      );
    },
    [roundId, qid]
  );
  await page.goto(`/play/?round=${roundId}`);
  await expect(page.getByRole("button", { name: "Kiểm tra" })).toBeVisible();
}

const log = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __speaks: { text: string; voice: string | null }[]; __plays: string[] };
    return { speaks: w.__speaks, plays: w.__plays };
  });

test.beforeEach(async ({ page }) => {
  await fakeMacChromeVoices(page);
});

test("câu có mp3: tự đọc phát mp3, không gọi Web Speech", async ({ page }) => {
  await openSingleQuestion(page, "lesson-01", "g-001");
  await expect.poll(async () => (await log(page)).plays.length).toBeGreaterThan(0);
  expect((await log(page)).speaks).toEqual([]);
});

test("câu không có mp3: Web Speech không dùng giọng vui (Albert…) mà dùng giọng tự nhiên", async ({ page }) => {
  // c-188 có chữ Việt trong đề nên không có mp3 (TD-15), buộc rơi về Web Speech.
  await openSingleQuestion(page, "round-1", "c-188");
  await expect.poll(async () => (await log(page)).speaks.length).toBeGreaterThan(0);
  for (const s of (await log(page)).speaks) {
    expect(s.voice, `giọng cho "${s.text}"`).not.toBeNull();
    expect(s.voice!).not.toMatch(NOVELTY);
  }
  expect((await log(page)).speaks[0].voice).toBe("Google US English");
});
