import { expect, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeText } from "../../src/lib/audio-key";

// Trợ giúp e2e cho Góc chơi (T-20, run 2026-12-02-game-corner).
// Đáp án lấy từ dữ liệu thật (lessons.json, lesson-questions.json, game-sentences.json,
// manifest mp3) và DOM của màn chơi; không đoán, không sửa mã sản phẩm.

export const GAMES_KEY = "english-garden:games:v1";
export const PROGRESS_KEY = "english-garden:progress:v1";
export const MOCK_KEY = "english-garden:mock-exam:v1";

export const GAME_IDS = ["pairs", "listen-find", "quick-sentences", "missing-word"] as const;
export type GameId = (typeof GAME_IDS)[number];

export const GAME_NAMES: Record<GameId, string> = {
  pairs: "Find the Pairs",
  "listen-find": "Listen and Find",
  "quick-sentences": "Quick Sentences",
  "missing-word": "Missing Word",
};
export const GAME_PROMPTS: Record<GameId, string> = {
  pairs: "Find the pairs.",
  "listen-find": "Listen and choose.",
  "quick-sentences": "Put the words in order.",
  "missing-word": "Look and choose.",
};

export const VIEWPORTS = [
  { name: "360x740", width: 360, height: 740 },
  { name: "1440x760", width: 1440, height: 760 },
] as const;

// ---- Dữ liệu thật ----

interface LessonWord {
  en: string;
  asset: string;
  alt: string;
}
export interface LessonJson {
  id: string;
  unit: number;
  titleEn: string;
  words: LessonWord[];
}
const readJson = <T>(rel: string): T =>
  JSON.parse(readFileSync(join(process.cwd(), rel), "utf8")) as T;

export const LESSONS: LessonJson[] = readJson<LessonJson[]>("src/data/lessons.json").sort(
  (a, b) => a.unit - b.unit
);
const ALL_WORDS: (LessonWord & { lessonId: string })[] = LESSONS.flatMap((l) =>
  l.words.map((w) => ({ ...w, lessonId: l.id }))
);

/** Từ của một tranh (theo đường dẫn asset). */
export function wordOfAsset(src: string): string {
  const path = new URL(src, "http://x").pathname;
  const w = ALL_WORDS.find((x) => x.asset === path);
  expect(w, `không có từ cho tranh ${path}`).toBeTruthy();
  return w!.en;
}

interface SentenceRef {
  sourceQuestionId: string;
  field: "words+endPunctuation" | "explanationEn";
  lessonId: string;
  games: string[];
  blankWord: string;
}
const QUESTIONS = readJson<Record<string, unknown>[]>("src/data/lesson-questions.json");
export const SENTENCE_REFS = readJson<SentenceRef[]>("src/data/game-sentences.json");

/** Văn bản câu nguồn theo id (đọc nguyên văn từ trường nguồn). */
export function sentenceText(sourceQuestionId: string): string {
  const ref = SENTENCE_REFS.find((r) => r.sourceQuestionId === sourceQuestionId);
  expect(ref, `không có câu nguồn ${sourceQuestionId}`).toBeTruthy();
  const q = QUESTIONS.find((x) => x.id === sourceQuestionId)!;
  if (ref!.field === "explanationEn") return String(q.explanationEn);
  return `${(q.words as string[]).join(" ")}${String(q.endPunctuation)}`;
}

const MANIFEST = readJson<{ byText: Record<string, string> }>("public/audio/manifest.json");
export function mp3Of(text: string): string {
  const p = MANIFEST.byText[normalizeText(text)];
  expect(p, `manifest thiếu "${text}"`).toBeTruthy();
  return p;
}

// ---- localStorage ----

export const SAMPLE_PROGRESS = {
  schemaVersion: 1,
  unlockedRoundIds: ["round-1", "round-2"],
  bestByRound: { "round-1": { score: 180, timeMs: 120000, achievedAtMs: 1764640000000 } },
  attempts: [],
  activeAttemptId: null,
};

/** Ghi một khóa localStorage (cần đã ở cùng origin). */
export async function setItem(page: Page, key: string, value: unknown) {
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(value)] as const);
}
export async function getItem(page: Page, key: string): Promise<string | null> {
  return page.evaluate((k) => localStorage.getItem(k), key);
}
export async function clearStorage(page: Page) {
  await page.evaluate(() => localStorage.clear());
}

// ---- Âm thanh ----

/**
 * Mock speechSynthesis (giống helpers.ts, có giọng en-US, không kêu).
 * Dùng Object.defineProperty: gán thẳng `w.speechSynthesis = …` không thay được
 * thuộc tính này trong Chromium (CR-06, xem sounds-helpers.ts).
 */
export async function mockSpeech(page: Page) {
  await page.addInitScript(() => {
    const voices = [{ lang: "en-US", name: "Mock EN" }];
    const w = window as unknown as { __spoken: string[] };
    w.__spoken = [];
    const synth = {
      __mock: true,
      getVoices: () => voices,
      cancel: () => {},
      speak: (u: { text: string }) => w.__spoken.push(u.text),
      pause: () => {},
      resume: () => {},
      speaking: false,
      pending: false,
      addEventListener: () => {},
      removeEventListener: () => {},
      onvoiceschanged: null,
    };
    function Utterance(this: Record<string, unknown>, text: string) {
      this.text = text;
      this.lang = "";
      this.rate = 1;
      this.addEventListener = () => {};
      this.removeEventListener = () => {};
    }
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: Utterance, configurable: true });
  });
}
/** Mock của mockSpeech đã thật sự thay window.speechSynthesis (gọi sau page.goto). */
export const speechIsMocked = (page: Page) =>
  page.evaluate(() => (window.speechSynthesis as unknown as { __mock?: unknown } | undefined)?.__mock === true);

/** Gỡ hẳn Web Speech khỏi window. */
export async function removeSpeech(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: undefined, configurable: true });
  });
}

/**
 * Ghi lại mọi HTMLMediaElement.play (pathname). Mặc định phát "xong" ngay ('ended' sau 20ms);
 * `passthrough` thì gọi play thật (trình duyệt tải và phát tệp mp3 thật).
 */
export async function recordMediaPlays(page: Page, opts: { passthrough?: boolean } = {}) {
  await page.addInitScript((passthrough: boolean) => {
    const w = window as unknown as { __plays: string[] };
    w.__plays = [];
    const realPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      w.__plays.push(new URL(this.currentSrc || this.src, location.href).pathname);
      if (passthrough) return realPlay.call(this);
      setTimeout(() => this.dispatchEvent(new Event("ended")), 20);
      return Promise.resolve();
    };
    if (!passthrough) HTMLMediaElement.prototype.pause = function () {};
  }, !!opts.passthrough);
}
export const plays = (page: Page) =>
  page.evaluate(() => (window as unknown as { __plays?: string[] }).__plays ?? []);
export const clearPlays = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { __plays: string[] }).__plays = [];
  });

// ---- Màn chơi ----

export const playUrl = (game: GameId, lesson = "lesson-01") =>
  `/games/play/?game=${game}&lesson=${lesson}`;

export const boardRegion = (page: Page, game: GameId) =>
  page.getByRole("region", { name: GAME_NAMES[game], exact: true });
export const statusRegion = (page: Page) =>
  page.getByRole("region", { name: "Trạng thái lượt chơi" });
export const countdownOverlay = (page: Page) => page.locator('div[role="status"][aria-live="assertive"]');
export const startButton = (page: Page) => page.getByRole("button", { name: "Bắt đầu", exact: true });
export const pauseButton = (page: Page) => page.getByRole("button", { name: "Tạm dừng", exact: true });
export const resumeButton = (page: Page) => page.getByRole("button", { name: "Tiếp tục", exact: true });
export const playAgainButton = (page: Page) => page.getByRole("button", { name: "Chơi lại", exact: true });
export const resultHeading = (page: Page) => page.getByRole("heading", { name: "Time's up!" });
export const timer = (page: Page) => page.getByRole("timer");

export async function score(page: Page): Promise<number> {
  const txt = await statusRegion(page).locator("p", { hasText: "Điểm:" }).innerText();
  return Number(txt.replace(/\D/g, ""));
}
export async function timerSeconds(page: Page): Promise<number> {
  const label = (await timer(page).getAttribute("aria-label")) ?? "";
  const m = /Còn lại (\d+) giây/.exec(label);
  expect(m, `nhãn đồng hồ lạ: "${label}"`).toBeTruthy();
  return Number(m![1]);
}

/** Mở thẳng link màn chơi; trang cần một chạm "Bắt đầu" (chưa có thao tác người dùng). */
export async function openGame(page: Page, game: GameId, lesson = "lesson-01") {
  await page.goto(playUrl(game, lesson));
  await expect(page.getByRole("heading", { level: 1, name: GAME_NAMES[game] })).toBeVisible();
  await expect(startButton(page)).toBeVisible();
}

/** Chờ hết 3-2-1 và "Go!": đồng hồ chạy, lớp phủ biến mất. */
export async function waitRunning(page: Page) {
  await expect(countdownOverlay(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(timer(page)).toBeVisible();
}

/** Bấm "Bắt đầu" rồi chờ vào trạng thái chơi. */
export async function startAndRun(page: Page) {
  await startButton(page).click();
  await waitRunning(page);
}

/**
 * Cho chạy hết giờ bằng page.clock (cần page.clock.install() trước goto).
 * Nhảy từng 5 giây để đồng hồ (setInterval 250ms) cập nhật, có nhịp thật ngắn để
 * âm thanh mock kết thúc (giờ đứng khi đang phát).
 */
export async function runToEnd(page: Page) {
  for (let i = 0; i < 40; i += 1) {
    if (await resultHeading(page).isVisible()) break;
    await page.clock.fastForward(5000);
    await page.waitForTimeout(80);
  }
  await expect(resultHeading(page)).toBeVisible();
}

// ---- Thao tác: chuột/chạm hoặc chỉ bàn phím ----

export type InputMode = "pointer" | "keyboard";

/** Nhấn Tab tới khi focus đúng phần tử `target` (tối đa 80 lần). */
export async function tabTo(page: Page, target: Locator) {
  const handle = await target.elementHandle();
  expect(handle, "không thấy phần tử để Tab tới").toBeTruthy();
  for (let i = 0; i < 80; i += 1) {
    const focused = await page.evaluate((el) => el === document.activeElement, handle);
    if (focused) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Không Tab tới được phần tử");
}

export async function activate(page: Page, target: Locator, mode: InputMode, key: "Enter" | " " = "Enter") {
  if (mode === "pointer") {
    await target.click();
    return;
  }
  await tabTo(page, target);
  await page.keyboard.press(key === " " ? "Space" : "Enter");
}

// ---- Lật thẻ tìm cặp ----

const pairCards = (page: Page) => boardRegion(page, "pairs").locator("ul > li > button");

async function cardInfo(page: Page) {
  return pairCards(page).evaluateAll((els) =>
    els.map((el) => {
      const img = el.querySelector("img");
      const span = el.querySelector("span[lang='en']");
      return {
        down: (el.getAttribute("aria-label") ?? "").startsWith("Thẻ số"),
        matched: el.getAttribute("aria-disabled") === "true",
        src: img ? img.getAttribute("src") : null,
        text: span ? (span.textContent ?? "").trim() : null,
      };
    })
  );
}
async function cardKey(page: Page, i: number): Promise<string> {
  await expect(pairCards(page).nth(i)).not.toHaveAttribute("aria-label", /^Thẻ số/);
  const info = (await cardInfo(page))[i];
  if (info.src) return wordOfAsset(info.src);
  expect(info.text, "thẻ chữ phải có chữ").toBeTruthy();
  return info.text!;
}

/**
 * Lật cho tới khi khớp đúng một cặp (thẻ sai thì nhớ rồi chờ úp lại). Trả từ của cặp.
 * `onMismatch` được gọi mỗi lần hai thẻ không khớp (để kiểm điểm không giảm).
 */
export async function matchOnePair(
  page: Page,
  mode: InputMode = "pointer",
  onMismatch?: () => Promise<void>
): Promise<string> {
  const cards = pairCards(page);
  const known = new Map<number, string>();
  for (let guard = 0; guard < 12; guard += 1) {
    const info = await cardInfo(page);
    const downIdx = info.map((c, i) => (c.down ? i : -1)).filter((i) => i >= 0);
    // 1) Đã biết hai thẻ úp cùng từ → lật cả hai.
    for (const a of downIdx) {
      const b = downIdx.find((x) => x !== a && known.has(a) && known.get(x) === known.get(a));
      if (b !== undefined) {
        await activate(page, cards.nth(a), mode);
        await activate(page, cards.nth(b), mode);
        await expect(cards.nth(b)).toHaveAttribute("aria-disabled", "true");
        return known.get(a)!;
      }
    }
    // 2) Lật một thẻ chưa biết.
    const a = downIdx.find((i) => !known.has(i));
    expect(a, "còn thẻ úp chưa biết").not.toBeUndefined();
    await activate(page, cards.nth(a!), mode);
    const ka = await cardKey(page, a!);
    known.set(a!, ka);
    const partner = downIdx.find((x) => x !== a && known.get(x) === ka);
    const b = partner ?? downIdx.find((i) => i !== a && !known.has(i));
    expect(b, "còn thẻ để lật thứ hai").not.toBeUndefined();
    await activate(page, cards.nth(b!), mode);
    const kb = await cardKey(page, b!);
    known.set(b!, kb);
    if (ka === kb) {
      await expect(cards.nth(b!)).toHaveAttribute("aria-disabled", "true");
      await expect(cards.nth(a!)).toHaveAttribute("aria-disabled", "true");
      return ka;
    }
    if (onMismatch) await onMismatch();
    await expect(cards.nth(a!)).toHaveAttribute("aria-label", /^Thẻ số/);
    await expect(cards.nth(b!)).toHaveAttribute("aria-label", /^Thẻ số/);
  }
  throw new Error("Không khớp được cặp nào");
}

/** Lật hai thẻ úp cho tới khi có một lần không khớp; trả về true khi đã thấy lượt sai. */
export async function makePairsMismatch(page: Page, check: (scoreBefore: number) => Promise<void>) {
  const cards = pairCards(page);
  for (let guard = 0; guard < 10; guard += 1) {
    const info = await cardInfo(page);
    const downIdx = info.map((c, i) => (c.down ? i : -1)).filter((i) => i >= 0);
    if (downIdx.length < 2) {
      // Bàn sắp chia lại: chờ bàn mới.
      await expect.poll(async () => (await cardInfo(page)).filter((c) => c.down).length).toBeGreaterThan(1);
      continue;
    }
    await cards.nth(downIdx[0]).click();
    const ka = await cardKey(page, downIdx[0]);
    const before = await score(page);
    // Chỉ xét lần phát của thẻ thứ hai (một cặp khớp trước đó có thể đã phát mp3).
    await clearPlays(page);
    await cards.nth(downIdx[1]).click();
    const kb = await cardKey(page, downIdx[1]);
    if (ka !== kb) {
      await check(before);
      await expect(cards.nth(downIdx[0])).toHaveAttribute("aria-label", /^Thẻ số/);
      return;
    }
  }
  throw new Error("Không tạo được lượt lật sai");
}

export const pairsFaceDownCount = async (page: Page) =>
  (await cardInfo(page)).filter((c) => c.down).length;
export const pairsMatchedCount = async (page: Page) =>
  (await cardInfo(page)).filter((c) => c.matched).length;
export const pairsCardCount = async (page: Page) => (await cardInfo(page)).length;

// ---- Nghe và tìm ----

const listenOptions = (page: Page) => boardRegion(page, "listen-find").locator("ul > li > button");
export const listenTextMode = (page: Page) =>
  boardRegion(page, "listen-find").locator("p[lang='en'][aria-live='polite']");

async function listenOptionWords(page: Page): Promise<string[]> {
  const srcs = await listenOptions(page).evaluateAll((els) =>
    els.map((el) => el.querySelector("img")?.getAttribute("src") ?? "")
  );
  return srcs.map(wordOfAsset);
}

/**
 * Từ đang được hỏi: ở chế độ mp3 là từ có mp3 khớp lần phát gần nhất (chờ có lần phát mới
 * sau clearPlays); ở chế độ chữ là chữ hiện trên màn.
 */
export async function listenTarget(page: Page, audioMode: "mp3" | "text"): Promise<string> {
  if (audioMode === "text") {
    await expect(listenTextMode(page)).toBeVisible();
    return (await listenTextMode(page).innerText()).trim();
  }
  await expect.poll(async () => (await plays(page)).length, { message: "chờ phát mp3 của từ" }).toBeGreaterThan(0);
  const last = (await plays(page)).at(-1)!;
  const words = await listenOptionWords(page);
  const hit = words.filter((w) => mp3Of(w) === last);
  expect(hit, `mp3 ${last} phải là của đúng một tranh`).toHaveLength(1);
  return hit[0];
}

/** Chọn tranh đúng (hoặc sai) của câu Nghe và tìm hiện tại. Trả từ đích. */
export async function answerListen(
  page: Page,
  opts: { correct: boolean; audioMode?: "mp3" | "text"; mode?: InputMode; prevTarget?: string }
): Promise<string> {
  const audioMode = opts.audioMode ?? "mp3";
  if (audioMode === "text" && opts.prevTarget) {
    // Chờ sang câu mới (từ đích khác câu trước).
    await expect(listenTextMode(page)).not.toHaveText(opts.prevTarget);
  }
  const target = await listenTarget(page, audioMode);
  const words = await listenOptionWords(page);
  expect(words).toHaveLength(3);
  const idx = opts.correct ? words.indexOf(target) : words.findIndex((w) => w !== target);
  if (opts.correct && audioMode === "mp3") await clearPlays(page);
  await activate(page, listenOptions(page).nth(idx), opts.mode ?? "pointer");
  return target;
}

// ---- Xếp câu nhanh ----

const qsBank = (page: Page) => page.getByRole("group", { name: "Thẻ chữ" });
const qsRow = (page: Page) => page.getByRole("group", { name: "Câu đang xếp" });

async function qsTileIds(page: Page): Promise<string[]> {
  return qsBank(page)
    .locator("button[data-tile]")
    .evaluateAll((els) => els.map((e) => e.getAttribute("data-tile") ?? ""));
}
const tileOrder = (id: string) => Number(id.split("#").at(-1));

/** Câu đang xếp (id nguồn và văn bản). */
export async function qsCurrent(page: Page): Promise<{ id: string; text: string }> {
  await expect(qsBank(page).locator("button[data-tile]").first()).toBeVisible();
  const id = (await qsTileIds(page))[0].split("#")[0];
  return { id, text: sentenceText(id) };
}

/** Xếp thẻ theo đúng (hoặc ngược) thứ tự nguồn. Trả văn bản câu. */
export async function solveQuick(
  page: Page,
  opts: { correct: boolean; mode?: InputMode } = { correct: true }
): Promise<string> {
  const cur = await qsCurrent(page);
  const ids = (await qsTileIds(page)).sort((a, b) => tileOrder(a) - tileOrder(b));
  const order = opts.correct ? ids : [...ids].reverse();
  for (const id of order) {
    await activate(page, qsBank(page).locator(`button[data-tile="${id}"]`), opts.mode ?? "pointer");
  }
  return cur.text;
}

/** Trả mọi thẻ đang trong dòng câu về ngân hàng. */
export async function clearQuickRow(page: Page) {
  const slots = qsRow(page).locator("button[data-slot]");
  while ((await slots.count()) > 0) await slots.first().click();
}
export const qsRowText = async (page: Page) =>
  (await qsRow(page).locator("button[data-slot]").allInnerTexts()).join(" ");

// ---- Câu thiếu từ ----

const mwOptions = (page: Page) => boardRegion(page, "missing-word").locator("ul > li > button");

export async function missingTarget(page: Page): Promise<string> {
  const img = boardRegion(page, "missing-word").locator("img").first();
  await expect(img).toBeVisible();
  return wordOfAsset((await img.getAttribute("src"))!);
}
export async function missingOptionTexts(page: Page): Promise<string[]> {
  return (await mwOptions(page).allInnerTexts()).map((t) => t.trim());
}
export const missingSentence = (page: Page) =>
  boardRegion(page, "missing-word").locator("p[lang='en'][aria-live='polite']");

export async function answerMissing(
  page: Page,
  opts: { correct: boolean; mode?: InputMode }
): Promise<string> {
  // Chờ câu đang có chỗ trống (sau câu đúng trước đó là câu mới).
  await expect(missingSentence(page)).toContainText("___");
  await expect(mwOptions(page).and(page.locator(":not([disabled])")).first()).toBeVisible();
  const target = await missingTarget(page);
  const options = await missingOptionTexts(page);
  expect(options, "Câu thiếu từ có 3 phương án").toHaveLength(3);
  const lower = options.map((o) => o.toLowerCase());
  expect(lower.filter((o) => o === target.toLowerCase()), "đúng một phương án đúng").toHaveLength(1);
  const idx = opts.correct
    ? lower.indexOf(target.toLowerCase())
    : lower.findIndex((o) => o !== target.toLowerCase());
  const before = await score(page);
  await activate(page, mwOptions(page).nth(idx), opts.mode ?? "pointer");
  if (opts.correct) await expect.poll(() => score(page), { message: "chọn đúng thì điểm tăng" }).toBeGreaterThan(before);
  return target;
}

// ---- Một thao tác đúng/sai bất kỳ trò ----

export async function correctAction(page: Page, game: GameId, mode: InputMode = "pointer") {
  if (game === "pairs") return matchOnePair(page, mode);
  if (game === "listen-find") return answerListen(page, { correct: true, mode });
  if (game === "quick-sentences") return solveQuick(page, { correct: true, mode });
  return answerMissing(page, { correct: true, mode });
}

// ---- Kiểm tra chung ----

const VI_CHARS =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

/** Văn bản nhìn thấy và alt trong vùng chơi không có chữ tiếng Việt. */
export async function expectNoVietnamese(page: Page, game: GameId) {
  const region = boardRegion(page, game);
  const text = await region.innerText();
  expect(text, `chữ trong vùng chơi: "${text}"`).not.toMatch(VI_CHARS);
  const alts = await region.locator("img").evaluateAll((els) => els.map((e) => e.getAttribute("alt") ?? ""));
  for (const a of alts) expect(a, `alt "${a}"`).not.toMatch(VI_CHARS);
  // Lời trong trò (nếu đang hiện) ở thanh trạng thái: combo "x2"/"x3".
  const combo = (await statusRegion(page).locator('[role="status"]').allInnerTexts()).join(" ");
  expect(combo).not.toMatch(VI_CHARS);
}

export async function expectNoScroll(page: Page) {
  const m = await page.evaluate(() => ({
    sh: document.documentElement.scrollHeight,
    ih: window.innerHeight,
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
  }));
  expect(m.sh, `cuộn dọc: scrollHeight ${m.sh} > innerHeight ${m.ih}`).toBeLessThanOrEqual(m.ih + 1);
  expect(m.sw, `cuộn ngang: scrollWidth ${m.sw} > clientWidth ${m.cw}`).toBeLessThanOrEqual(m.cw);
}

export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow, "không được cuộn ngang").toBeLessThanOrEqual(0);
}

/** Mọi a/button nhìn thấy (không bị lớp phủ ẩn) có kích thước ≥ 44×44. */
export async function expectTouchTargets(page: Page, scope?: Locator) {
  const root = scope ?? page.locator("body");
  const small = await root.locator("a, button").evaluateAll((els) =>
    els
      .filter((el) => {
        const h = el as HTMLElement;
        if (!h.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true })) return false;
        const r = h.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        // bỏ phần tử sr-only (clip 1px)
        const cs = getComputedStyle(h);
        return !(cs.position === "absolute" && r.width <= 1 && r.height <= 1);
      })
      .map((el) => {
        // Kích thước bố cục (offset*), không tính transform tạm thời của hiệu ứng nảy/lật.
        const h = el as HTMLElement;
        return {
          name: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40),
          w: h.offsetWidth,
          h: h.offsetHeight,
        };
      })
      .filter((x) => x.w < 44 || x.h < 44)
  );
  expect(small, `a/button nhỏ hơn 44×44: ${JSON.stringify(small)}`).toEqual([]);
}
