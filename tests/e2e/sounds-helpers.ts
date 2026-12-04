import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeText } from "../../src/lib/audio-key";

// Trợ giúp e2e cho Luyện âm (T-17, run 2026-12-04-phonics-practice).
// Đáp án lấy từ dữ liệu thật (src/data/phonics.json, manifest mp3) và DOM của
// src/components/phonics/; không đoán, không sửa mã sản phẩm.
// Âm thanh (mock/gỡ Web Speech, ghi lần phát mp3) và đo bố cục dùng lại từ games-helpers.ts.
export {
  PROGRESS_KEY,
  SAMPLE_PROGRESS,
  VIEWPORTS,
  clearPlays,
  expectNoScroll,
  expectTouchTargets,
  getItem,
  plays,
  recordMediaPlays,
  removeSpeech,
  setItem,
  tabTo,
} from "./games-helpers";
import { tabTo } from "./games-helpers";

export const PHONICS_KEY = "english-garden:phonics:v1";

// ---- Dữ liệu thật ----

export interface PhonicsMark {
  start: number;
  end: number;
}
export interface MeetWord {
  en: string;
  asset: string;
  alt: string;
  marks: PhonicsMark[];
}
export interface PhonicsOption {
  id: string;
  en: string;
  asset: string;
  alt: string;
  hasSound: boolean;
}
export interface PhonicsItem {
  id: string;
  step: "find" | "odd";
  promptEn: string;
  explanationEn: string;
  options: PhonicsOption[];
  correctOptionId: string;
}
export interface PhonicsSetJson {
  lessonId: string;
  unit: number;
  sound: string;
  titleEn: string;
  meet: MeetWord[];
  items: PhonicsItem[];
}

const readJson = <T>(rel: string): T =>
  JSON.parse(readFileSync(join(process.cwd(), rel), "utf8")) as T;

export const SETS: PhonicsSetJson[] = readJson<PhonicsSetJson[]>("src/data/phonics.json").sort(
  (a, b) => a.unit - b.unit
);

export function setOf(lessonId: string): PhonicsSetJson {
  const s = SETS.find((x) => x.lessonId === lessonId);
  expect(s, `không có bộ âm ${lessonId}`).toBeTruthy();
  return s!;
}

/** Nhãn chữ đích hiển thị (C-2): phần sau "Sound " của titleEn, vd "qu" ở U5. */
export function labelOf(set: PhonicsSetJson): string {
  const m = /^Sound\s+(.+)$/.exec(set.titleEn.trim());
  expect(m, `titleEn lạ: ${set.titleEn}`).toBeTruthy();
  return m![1].trim().toLowerCase();
}

/** Hàng câu chấm điểm theo thứ tự màn chơi: mọi câu Find rồi mọi câu Odd one out. */
export function queueOf(set: PhonicsSetJson): PhonicsItem[] {
  return [...set.items.filter((i) => i.step === "find"), ...set.items.filter((i) => i.step === "odd")];
}

/** Từ vựng (chữ thường) được phép phát của một bộ: từ Meet và từ trên tranh. */
export function vocabularyOf(set: PhonicsSetJson): Set<string> {
  const v = new Set<string>();
  set.meet.forEach((w) => v.add(w.en));
  set.items.forEach((i) => i.options.forEach((o) => v.add(o.en)));
  return v;
}

const MANIFEST = readJson<{ byText: Record<string, string> }>("public/audio/manifest.json");
export function mp3Of(text: string): string {
  const p = MANIFEST.byText[normalizeText(text)];
  expect(p, `manifest thiếu "${text}"`).toBeTruthy();
  return p;
}
/** Văn bản của một tệp mp3 (tra ngược manifest), hoặc null nếu tệp lạ. */
export function textOfMp3(path: string): string | null {
  const hit = Object.entries(MANIFEST.byText).find(([, p]) => p === path);
  return hit ? hit[0] : null;
}

/** Chuỗi chỉ gồm chữ/âm đứng riêng (mỗi cụm chữ dài 1–2). "ox" là từ thật của bài. */
export function isBareSound(text: string): boolean {
  if (text.trim().toLowerCase() === "ox") return false;
  const tokens = text.split(/[^A-Za-z]+/).filter((t) => t.length > 0);
  return tokens.length > 0 && tokens.every((t) => t.length <= 2);
}

// ---- Ghi lời Web Speech / nhận diện giọng nói ----

/**
 * Mock speechSynthesis bằng Object.defineProperty. Gán thẳng `window.speechSynthesis = …`
 * (như games-helpers.ts/helpers.ts) KHÔNG thay được thuộc tính này trong Chromium
 * (đã thử: vẫn là speechSynthesis thật), nên ở đây dùng defineProperty.
 * speak() ghi văn bản vào window.__spoken và phát 'end' sau 20ms.
 */
export async function mockSpeech(page: Page) {
  await page.addInitScript(() => {
    const voices = [{ lang: "en-US", name: "Samantha", localService: true, default: true, voiceURI: "Samantha" }];
    const w = window as unknown as { __spoken: string[] };
    w.__spoken = [];
    const synth = {
      getVoices: () => voices,
      cancel: () => {},
      speak: (u: { text: string; __fire: (t: string) => void }) => {
        w.__spoken.push(u.text);
        setTimeout(() => u.__fire("end"), 20);
      },
      pause: () => {},
      resume: () => {},
      speaking: false,
      pending: false,
      paused: false,
      addEventListener: () => {},
      removeEventListener: () => {},
      onvoiceschanged: null,
    };
    function Utterance(this: Record<string, unknown>, text: string) {
      const listeners: Record<string, Array<() => void>> = {};
      this.text = text;
      this.lang = "";
      this.rate = 1;
      this.voice = null;
      this.addEventListener = (t: string, f: () => void) => {
        (listeners[t] ??= []).push(f);
      };
      this.removeEventListener = (t: string, f: () => void) => {
        listeners[t] = (listeners[t] ?? []).filter((x) => x !== f);
      };
      this.__fire = (t: string) => {
        (listeners[t] ?? []).forEach((f) => f());
        const on = this[`on${t}`];
        if (typeof on === "function") (on as () => void)();
      };
    }
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: Utterance, configurable: true });
  });
}
/** Mock đã thật sự thay speechSynthesis (để kiểm "không gọi speak" không bị rỗng giả). */
export const speechIsMocked = (page: Page) =>
  page.evaluate(() => Array.isArray((window as unknown as { __spoken?: unknown }).__spoken) &&
    typeof (window.speechSynthesis as unknown as { pending?: unknown }).pending === "boolean" &&
    window.speechSynthesis.getVoices()[0]?.name === "Samantha");

export const spoken = (page: Page) =>
  page.evaluate(() => (window as unknown as { __spoken?: string[] }).__spoken ?? []);

/** Cài SpeechRecognition giả để biết trang có dùng nhận diện giọng nói không. */
export async function trapSpeechRecognition(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown> & { __srUsed: number; __micUsed: number };
    w.__srUsed = 0;
    w.__micUsed = 0;
    const Fake = function () {
      w.__srUsed += 1;
      return { start() {}, stop() {}, abort() {}, addEventListener() {} };
    };
    w.SpeechRecognition = Fake;
    w.webkitSpeechRecognition = Fake;
    if (navigator.mediaDevices) {
      navigator.mediaDevices.getUserMedia = () => {
        w.__micUsed += 1;
        return Promise.reject(new Error("blocked by test"));
      };
    }
  });
}
export const speechRecognitionUses = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __srUsed?: number; __micUsed?: number };
    return { recognition: w.__srUsed ?? 0, mic: w.__micUsed ?? 0 };
  });

/** Chặn mọi request ra ngoài origin (abort) và ghi lại để khẳng định là không có. */
export function trackExternalRequests(page: Page, origin: string): string[] {
  const external: string[] = [];
  page.on("request", (r) => {
    const u = r.url();
    if (u.startsWith("data:") || u.startsWith("blob:")) return;
    if (new URL(u).origin !== origin) external.push(u);
  });
  return external;
}

/** Ghi lỗi trang và lỗi console (bỏ lỗi tải tài nguyên do test tự chặn). */
export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (/Failed to load resource|net::ERR_FAILED|ERR_ABORTED/.test(t)) return;
    errors.push(`console: ${t}`);
  });
  return errors;
}

// ---- Màn Luyện âm ----

export const soundsUrl = (unit: number) => `/sounds/?unit=${unit}`;
export const lessonUrl = (unit: number) => `/lessons/?unit=${unit}`;

export const title = (page: Page) => page.getByRole("heading", { level: 1 });
export const stepBar = (page: Page) => page.getByRole("navigation", { name: "Các bước" });
export const currentStep = (page: Page) => stepBar(page).locator('li[aria-current="step"]');
export const meetPrompt = (page: Page) => page.getByRole("heading", { level: 2, name: "Listen and look." });
/** Thẻ âm mẫu (full ở Meet, compact ở Find/Odd). */
export const soundCard = (page: Page) => page.getByRole("region", { name: "Từ mẫu" });
export const itemPrompt = (page: Page) => page.locator('h2[id^="phonics-prompt-"]');
export const tileList = (page: Page) => page.locator('ul[aria-labelledby^="phonics-prompt-"]');
export const tiles = (page: Page) => tileList(page).locator(":scope > li");
export const tileButtons = (page: Page) => tiles(page).locator(":scope > button[aria-pressed]");
export const tileSpeakers = (page: Page) => tiles(page).locator(":scope > button:not([aria-pressed])");
export const tileWords = (page: Page) => tiles(page).locator(":scope > span[lang='en']");
export const feedbackStatus = (page: Page) => page.locator('main div[role="status"][aria-live="polite"]');
export const audioAlert = (page: Page) =>
  page.getByRole("alert").filter({ hasText: "Không phát được âm thanh. Bé đọc chữ dưới tranh nhé." });
export const checkButton = (page: Page) => page.getByRole("button", { name: "Kiểm tra", exact: true });
export const nextButton = (page: Page) => page.getByRole("button", { name: "Tiếp", exact: true });
export const resultButton = (page: Page) => page.getByRole("button", { name: "Xem kết quả", exact: true });
export const resultRegion = (page: Page) => page.getByRole("region", { name: /^Hoàn thành:/ });
export const restartButton = (page: Page) => page.getByRole("button", { name: "Làm lại", exact: true });
export const newBest = (page: Page) => page.getByText("Kết quả tốt nhất mới!", { exact: true });

export const FB = {
  retry: "Chưa đúng. Thử lại nhé!",
  correct: "Đúng rồi!",
  wrong: "Chưa đúng. Xem tranh có dấu ✓ nhé.",
} as const;

/** Mở thẳng /sounds/?unit=N và chờ bước Meet. */
export async function openSounds(page: Page, set: PhonicsSetJson) {
  await page.goto(soundsUrl(set.unit));
  await expectMeet(page, set);
}

export async function expectMeet(page: Page, set: PhonicsSetJson) {
  await expect(title(page)).toHaveText(set.titleEn);
  await expect(meetPrompt(page)).toBeVisible();
  await expect(currentStep(page)).toContainText("Meet");
  const card = soundCard(page);
  await expect(card.locator(":scope > ul > li")).toHaveCount(set.meet.length);
}

/**
 * Meet tô đúng chữ đích theo marks của dữ liệu: mỗi từ có đúng các đoạn <mark>
 * như marks, chữ lớn của thẻ là nhãn đích (vd "qu").
 */
export async function expectMeetHighlights(page: Page, set: PhonicsSetJson) {
  const card = soundCard(page);
  await expect(card.locator(":scope > span[lang='en']").first()).toHaveText(labelOf(set));
  const items = card.locator(":scope > ul > li");
  for (let i = 0; i < set.meet.length; i += 1) {
    const w = set.meet[i];
    const li = items.nth(i);
    await expect(li.locator("img")).toHaveAttribute("src", w.asset);
    await expect(li.locator("img")).toHaveAttribute("alt", w.alt);
    const word = li.locator(":scope > span").first();
    await expect(word).toHaveText(w.en);
    const marked = await word.locator("mark").allInnerTexts();
    expect(marked, `chữ tô của "${w.en}"`).toEqual(w.marks.map((m) => w.en.slice(m.start, m.end)));
    for (const m of marked) expect(labelOf(set)).toContain(m.toLowerCase());
  }
}

/** Từ của các tranh đang hiện (theo src tranh), đúng thứ tự DOM. */
export async function tileAssets(page: Page): Promise<string[]> {
  return tileButtons(page).evaluateAll((els) =>
    els.map((el) => new URL(el.querySelector("img")!.getAttribute("src")!, location.href).pathname)
  );
}

/** Khẳng định màn đang ở đúng câu `item` (bước, đề, tranh và alt theo dữ liệu). */
export async function expectItem(page: Page, item: PhonicsItem) {
  await expect(currentStep(page)).toContainText(item.step === "find" ? "Find" : "Odd one out");
  await expect(itemPrompt(page)).toHaveText(item.promptEn);
  await expect(tileButtons(page)).toHaveCount(item.options.length);
  expect(await tileAssets(page)).toEqual(item.options.map((o) => o.asset));
  for (let i = 0; i < item.options.length; i += 1) {
    await expect(tileButtons(page).nth(i).locator("img")).toHaveAttribute("alt", item.options[i].alt);
  }
}

export const correctIndex = (item: PhonicsItem) =>
  item.options.findIndex((o) => o.id === item.correctOptionId);
export const wrongIndex = (item: PhonicsItem, skip: number[] = []) =>
  item.options.findIndex((o, i) => o.id !== item.correctOptionId && !skip.includes(i));

export type InputMode = "pointer" | "keyboard";

export async function press(page: Page, target: Locator, mode: InputMode) {
  if (mode === "pointer") {
    await target.click();
    return;
  }
  await tabTo(page, target);
  await expectFocusVisible(target);
  await page.keyboard.press("Enter");
}

/** Phần tử đang focus có viền focus nhìn thấy (outline hoặc box-shadow). */
export async function expectFocusVisible(target: Locator) {
  const st = await target.evaluate((el) => {
    const cs = getComputedStyle(el);
    return {
      focused: el === document.activeElement,
      fv: el.matches(":focus-visible"),
      outline: cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0,
      shadow: cs.boxShadow !== "none",
    };
  });
  expect(st.focused, "phần tử phải đang focus").toBe(true);
  expect(st.fv, "focus bằng bàn phím phải là :focus-visible").toBe(true);
  expect(st.outline || st.shadow, "phải có viền focus nhìn thấy").toBe(true);
}

/** Chọn tranh thứ `idx` rồi bấm "Kiểm tra". */
export async function chooseAndCheck(page: Page, idx: number, mode: InputMode = "pointer") {
  await press(page, tileButtons(page).nth(idx), mode);
  await expect(tileButtons(page).nth(idx)).toHaveAttribute("aria-pressed", "true");
  await expect(checkButton(page)).toBeEnabled();
  await press(page, checkButton(page), mode);
}

/** Trước khi chấm: không lộ đáp án (không ✓/✗, không chữ dưới tranh, không giải thích). */
export async function expectNoAnswerShown(page: Page, item: PhonicsItem, opts: { fallback?: boolean } = {}) {
  await expect(tiles(page).locator("span[aria-hidden='true']", { hasText: /^[✓✗]$/ })).toHaveCount(0);
  await expect(tileButtons(page).locator(".sr-only")).toHaveCount(0);
  if (opts.fallback) {
    // C-12: chế độ thay thế hiện chữ dưới tranh, không tô chữ đích trước khi chấm.
    await expect(tileWords(page)).toHaveText(item.options.map((o) => o.en));
    await expect(tiles(page).locator("mark")).toHaveCount(0);
  } else {
    await expect(tileWords(page)).toHaveCount(0);
  }
  await expect(feedbackStatus(page)).not.toContainText(item.explanationEn);
}

/** Sau khi chấm: tranh đúng có ✓, chữ dưới tranh, giải thích lấy từ dữ liệu. */
export async function expectGraded(page: Page, item: PhonicsItem, correct: boolean) {
  await expect(feedbackStatus(page)).toContainText(correct ? FB.correct : FB.wrong);
  await expect(feedbackStatus(page).locator("p[lang='en']")).toHaveText(item.explanationEn);
  const ci = correctIndex(item);
  await expect(tiles(page).nth(ci).locator("span[aria-hidden='true']", { hasText: "✓" })).toBeVisible();
  await expect(tileButtons(page).nth(ci)).toContainText("đáp án đúng");
  await expect(tileWords(page)).toHaveText(item.options.map((o) => o.en));
}

/** Bấm "Tiếp" / "Xem kết quả" sau khi chấm. */
export async function goNext(page: Page, isLast: boolean, mode: InputMode = "pointer") {
  await press(page, isLast ? resultButton(page) : nextButton(page), mode);
}

/** Từ Meet sang câu đầu. */
export async function leaveMeet(page: Page, mode: InputMode = "pointer") {
  await press(page, nextButton(page), mode);
}

/**
 * Làm một câu. `plan`: "correct" (đúng ngay), "retry" (sai lần 1, đúng lần 2),
 * "wrong" (sai cả 2 lần). Kiểm phản hồi từng bước.
 */
export async function answerItem(
  page: Page,
  item: PhonicsItem,
  plan: "correct" | "retry" | "wrong",
  opts: { mode?: InputMode; fallback?: boolean; onRetry?: () => Promise<void> } = {}
) {
  const mode = opts.mode ?? "pointer";
  await expectItem(page, item);
  await expectNoAnswerShown(page, item, { fallback: opts.fallback });
  await expect(checkButton(page)).toBeDisabled();
  const ci = correctIndex(item);
  if (plan === "correct") {
    await chooseAndCheck(page, ci, mode);
    await expectGraded(page, item, true);
    return;
  }
  const w1 = wrongIndex(item);
  await chooseAndCheck(page, w1, mode);
  // Sai lần 1: thử lại, không lộ đáp án, bỏ chọn.
  await expect(feedbackStatus(page)).toHaveText(FB.retry);
  await expectNoAnswerShown(page, item, { fallback: opts.fallback });
  await expect(tileButtons(page).and(page.locator('[aria-pressed="true"]'))).toHaveCount(0);
  await expect(checkButton(page)).toBeDisabled();
  await expect(nextButton(page)).toHaveCount(0);
  if (opts.onRetry) await opts.onRetry();
  if (plan === "retry") {
    await chooseAndCheck(page, ci, mode);
    await expectGraded(page, item, true);
    return;
  }
  const w2 = wrongIndex(item, [w1]);
  await chooseAndCheck(page, w2 >= 0 ? w2 : w1, mode);
  await expectGraded(page, item, false);
  await expect(tiles(page).nth(w2 >= 0 ? w2 : w1).locator("span[aria-hidden='true']", { hasText: "✗" })).toBeVisible();
}

/** Màn kết quả: sao, số câu đúng, điểm. */
export async function expectResult(page: Page, set: PhonicsSetJson, correct: number) {
  const total = queueOf(set).length;
  const stars = correct >= total ? 3 : correct / total >= 0.6 ? 2 : 1;
  const region = resultRegion(page);
  await expect(region).toBeVisible();
  await expect(region.getByRole("heading", { level: 2 })).toHaveText(`Hoàn thành: ${set.titleEn}`);
  await expect(region.getByRole("img", { name: `${stars} trên 3 sao` })).toBeVisible();
  await expect(region).toContainText(`Đúng ${correct}/${total} câu · ${correct * 10}/${total * 10} điểm`);
  return { stars, total };
}

// ---- Văn bản tiếng Việt ----

const VI_CHARS =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

/**
 * Chữ nhìn thấy (bỏ phần sr-only dành cho trình đọc màn hình) và alt trong vùng
 * đề/tranh/giải thích không có chữ tiếng Việt.
 */
export async function expectNoVietnameseIn(scope: Locator, label: string) {
  const { text, alts } = await scope.evaluate((root) => {
    const parts: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const p = n.parentElement;
      if (!p || p.closest(".sr-only")) continue;
      if (!p.checkVisibility()) continue;
      parts.push(n.textContent ?? "");
    }
    const alts = Array.from(root.querySelectorAll("img")).map((i) => i.getAttribute("alt") ?? "");
    return { text: parts.join(" "), alts };
  });
  expect(text, `${label}: "${text}"`).not.toMatch(VI_CHARS);
  for (const a of alts) expect(a, `${label} alt "${a}"`).not.toMatch(VI_CHARS);
}

export async function expectNoVietnameseInLearning(page: Page) {
  await expectNoVietnameseIn(title(page), "tiêu đề");
  await expectNoVietnameseIn(stepBar(page), "thanh bước");
  if (await meetPrompt(page).count()) await expectNoVietnameseIn(meetPrompt(page), "đề Meet");
  await expectNoVietnameseIn(soundCard(page), "thẻ âm");
  if (await itemPrompt(page).count()) await expectNoVietnameseIn(itemPrompt(page), "đề");
  if (await tileList(page).count()) await expectNoVietnameseIn(tileList(page), "tranh");
  const expl = feedbackStatus(page).locator("p[lang='en']");
  if (await expl.count()) await expectNoVietnameseIn(expl, "giải thích");
}

// ---- Bố cục ----

/** Mọi a/button nhìn thấy nằm trọn trong khung nhìn. */
export async function expectButtonsInViewport(page: Page) {
  const out = await page.locator("a, button").evaluateAll((els) =>
    els
      .filter((el) => (el as HTMLElement).checkVisibility() && el.getBoundingClientRect().width > 1)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          name: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40),
          l: Math.round(r.left),
          t: Math.round(r.top),
          r: Math.round(r.right),
          b: Math.round(r.bottom),
        };
      })
      .filter((x) => x.l < 0 || x.t < 0 || x.r > window.innerWidth + 1 || x.b > window.innerHeight + 1)
  );
  expect(out, `a/button ra ngoài khung: ${JSON.stringify(out)}`).toEqual([]);
}

/** Tranh chọn có kích thước dùng được (≥ 44×44), không bị bóp mất. */
export async function expectTilesUsable(page: Page) {
  const small = await tileButtons(page).evaluateAll((els) =>
    els
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width < 44 || r.height < 44)
      .map((r) => `${Math.round(r.width)}×${Math.round(r.height)}`)
  );
  expect(small, `tranh nhỏ hơn 44×44: ${small.join(", ")}`).toEqual([]);
}

/** Thư mục ảnh chụp: SOUNDS_SHOTS_DIR (qa-logs của run) nếu có, ngược lại test-results. */
export function shotPath(info: TestInfo, name: string): string {
  const dir = process.env.SOUNDS_SHOTS_DIR;
  if (!dir) return info.outputPath(`${name}.png`);
  mkdirSync(dir, { recursive: true });
  return join(dir, `${info.project.name}-${name}.png`);
}
