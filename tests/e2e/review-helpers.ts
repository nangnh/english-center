import { expect, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Trợ giúp e2e cho Sổ ôn tập (T-19, run 2026-12-05-daily-review).
// Đáp án lấy từ dữ liệu thật (src/data) và DOM của màn chơi; không đoán, không sửa mã sản phẩm.
// Ngày dùng page.clock (múi giờ Asia/Ho_Chi_Minh đặt ở review.spec.ts bằng test.use).

export const REVIEW_KEY = "english-garden:review:v1";
export const PROGRESS_KEY = "english-garden:progress:v1";
export const MOCK_KEY = "english-garden:mock-exam:v1";

// ---- Ngày giả ----

/** Ngày D (thứ Hai 07/12/2026, giờ Việt Nam). Mọi ngày khác tính bằng số ngày lệch so với D. */
export const DAY0 = { y: 2026, m: 12, d: 7 } as const;

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 'YYYY-MM-DD' của ngày D+offset (lịch thuần, không phụ thuộc múi giờ máy chạy test). */
export function dayStr(offset: number): string {
  const t = new Date(Date.UTC(DAY0.y, DAY0.m - 1, DAY0.d + offset));
  return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
}

/** Thời điểm (Date) của ngày D+offset lúc hh:mm giờ Việt Nam (UTC+7, không có DST). */
export function ictDate(offset: number, hh = 10, mm = 0): Date {
  return new Date(Date.UTC(DAY0.y, DAY0.m - 1, DAY0.d + offset, hh - 7, mm, 0));
}

/** Cài đồng hồ giả ở ngày D+offset (gọi một lần, trước page.goto đầu tiên). */
export async function installClock(page: Page, offset = 0, hh = 10, mm = 0) {
  await page.clock.install({ time: ictDate(offset, hh, mm) });
}

/** Đổi sang ngày D+offset giữa chừng (localStorage giữ nguyên). */
export async function setDay(page: Page, offset: number, hh = 10, mm = 0) {
  await page.clock.setSystemTime(ictDate(offset, hh, mm));
}

// ---- Khóa localStorage ----

/** Ghi sẵn các khóa trước khi trang chạy, chỉ lần đầu của tab (reload không ghi đè). */
export async function seedKeys(page: Page, items: Record<string, unknown>) {
  await page.addInitScript((entries: Record<string, string>) => {
    if (window.sessionStorage.getItem("__e2e_seeded")) return;
    window.sessionStorage.setItem("__e2e_seeded", "1");
    for (const [k, v] of Object.entries(entries)) window.localStorage.setItem(k, v);
  }, Object.fromEntries(Object.entries(items).map(([k, v]) => [k, JSON.stringify(v)])));
}

export interface SeedEntry {
  wrongCount?: number;
  lastWrongDayOffset?: number;
  /** Mốc ms của lần sai (mặc định: ngày sai lúc 10:00 + chỉ số để có thứ tự cố định). */
  lastWrongAtMs?: number;
  correctDayOffsets?: number[];
  lastReviewedAtMs?: number;
  focusPairIds?: string[];
}

/** Dựng một ReviewStore đúng schema v1 với các mục cho trước (theo thứ tự = thứ tự sai cũ → mới). */
export function reviewStoreOf(entries: Array<[string, SeedEntry]>, extra: Record<string, unknown> = {}) {
  const out: Record<string, unknown> = {};
  entries.forEach(([id, e], i) => {
    const off = e.lastWrongDayOffset ?? 0;
    const at = e.lastWrongAtMs ?? ictDate(off, 10, i).getTime();
    out[id] = {
      wrongCount: e.wrongCount ?? 1,
      firstWrongAtMs: at,
      lastWrongAtMs: at,
      lastWrongDay: dayStr(off),
      correctDays: (e.correctDayOffsets ?? []).map(dayStr),
      ...(e.lastReviewedAtMs !== undefined ? { lastReviewedAtMs: e.lastReviewedAtMs } : {}),
      ...(e.focusPairIds ? { focusPairIds: e.focusPairIds } : {}),
    };
  });
  return {
    schemaVersion: 1,
    entries: out,
    studyDays: [],
    streak: { lastDay: null, length: 0 },
    lastReviewDoneDay: null,
    ...extra,
  };
}

export interface ReviewJson {
  schemaVersion: number;
  entries: Record<
    string,
    {
      wrongCount: number;
      lastWrongDay: string;
      correctDays: string[];
      lastReviewedAtMs?: number;
      focusPairIds?: string[];
    }
  >;
  studyDays: string[];
  streak: { lastDay: string | null; length: number };
  lastReviewDoneDay: string | null;
}

export async function rawItem(page: Page, key: string): Promise<string | null> {
  return page.evaluate((k) => window.localStorage.getItem(k), key);
}
export async function readReview(page: Page): Promise<ReviewJson> {
  const raw = await rawItem(page, REVIEW_KEY);
  expect(raw, "khóa review chưa có").not.toBeNull();
  return JSON.parse(raw as string) as ReviewJson;
}
export async function reviewIds(page: Page): Promise<string[]> {
  const raw = await rawItem(page, REVIEW_KEY);
  return raw ? Object.keys((JSON.parse(raw) as ReviewJson).entries).sort() : [];
}
export interface ProgressJson {
  attempts: Array<{ id: string }>;
  bestByRound: Record<string, unknown>;
  unlockedRoundIds: string[];
  activeAttemptId: string | null;
  [k: string]: unknown;
}
export async function readProgress(page: Page): Promise<ProgressJson | null> {
  const raw = await rawItem(page, PROGRESS_KEY);
  return raw ? (JSON.parse(raw) as ProgressJson) : null;
}
/** Phần tiến bộ KHÔNG được đổi bởi lượt ôn: attempts, kỷ lục, mở khóa và mọi khóa khác trừ activeAttemptId. */
export async function progressStable(page: Page): Promise<string> {
  const p = await readProgress(page);
  if (!p) return "null";
  const { activeAttemptId: _a, ...rest } = p;
  void _a;
  return JSON.stringify(rest);
}

// ---- Dữ liệu thật ----

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(join(process.cwd(), rel), "utf8")) as T;

export interface DataQuestion {
  id: string;
  kind: string;
  questionEn?: string;
  promptImage?: { asset: string; alt: string };
  options?: Array<{ id: string; textEn?: string }>;
  correctOptionId?: string;
  speechTextEn?: string;
  words?: string[];
  endPunctuation?: string;
  answerEn?: string;
  pairs?: Array<{ id: string; leftEn: string; rightAlt: string }>;
  readingFallback?: { promptEn: string; questionEn?: string };
}

export const ALL_QUESTIONS: DataQuestion[] = [
  ...readJson<DataQuestion[]>("src/data/questions.json"),
  ...readJson<DataQuestion[]>("src/data/lesson-questions.json"),
];
export function dataQuestion(id: string): DataQuestion {
  const q = ALL_QUESTIONS.find((x) => x.id === id);
  expect(q, `không có câu ${id}`).toBeTruthy();
  return q!;
}
export const optionText = (q: DataQuestion, optionId: string) =>
  q.options!.find((o) => o.id === optionId)!.textEn!;

// ---- Âm thanh, mạng ----

/** Mock speechSynthesis bằng Object.defineProperty (gán thẳng không thay được trong Chromium). Ghi văn bản vào window.__spoken. */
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
      this.removeEventListener = () => {};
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

/** Gỡ hẳn Web Speech (như trình duyệt không hỗ trợ). */
export async function removeSpeech(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: undefined, configurable: true });
  });
}

/** Chặn mọi mp3 trong /audio/ (mô phỏng không tải được âm thanh). Trả về danh sách yêu cầu bị chặn. */
export async function blockMp3(page: Page): Promise<string[]> {
  const blocked: string[] = [];
  await page.route("**/audio/*.mp3", (route) => {
    blocked.push(route.request().url());
    return route.abort();
  });
  return blocked;
}

/** Ghi mọi request ra ngoài origin (không được có). */
export function trackExternalRequests(page: Page, origin: string): string[] {
  const external: string[] = [];
  page.on("request", (r) => {
    const u = r.url();
    if (u.startsWith("data:") || u.startsWith("blob:") || u.startsWith("about:")) return;
    if (new URL(u).origin !== origin) external.push(u);
  });
  return external;
}

/** Ghi lỗi trang và lỗi console (bỏ lỗi tải tài nguyên do test tự chặn). */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (/Failed to load resource|net::ERR_FAILED|ERR_ABORTED/.test(t)) return;
    // Next tự báo khi page.goto() của test hủy một yêu cầu prefetch RSC đang bay (không phải lỗi trang).
    if (/^Failed to fetch RSC payload for .*Falling back to browser navigation/s.test(t)) return;
    errors.push(`console: ${t}`);
  });
  return errors;
}

// ---- Bàn phím ----

/** Tab tới khi `target` có focus (tối đa 80 lần). */
export async function tabTo(page: Page, target: Locator, max = 80) {
  for (let i = 0; i < max; i += 1) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Tab không tới được phần tử");
}

/** Phần tử đang focus bằng bàn phím có viền focus nhìn thấy. */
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

// ---- Màn ôn tập và trang chủ ----

export const REVIEW_URL = "/play/?round=review";

export const cardOf = (page: Page) => page.locator('section[aria-labelledby="review-h"]');
export const cardTitle = (page: Page) => page.getByRole("heading", { level: 2, name: "Ôn tập hôm nay" });
export const checkBtn = (page: Page) => page.getByRole("button", { name: "Kiểm tra", exact: true });
export const retryBtn = (page: Page) => page.getByRole("button", { name: /Thử lại/ });
export const nextBtn = (page: Page) => page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ });
export const finishedTitle = (page: Page) => page.getByRole("heading", { level: 1, name: "Bé ôn xong rồi!" });

/** Mở trang chủ và chờ thẻ ôn tập đọc xong sổ (có nội dung thật, không còn khung trống). */
export async function openHome(page: Page) {
  await page.goto("/");
  await expect(cardTitle(page)).toBeVisible();
  await expect(cardOf(page).locator("p, a").first()).toBeVisible();
}

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Chọn đáp án chọn-chữ theo văn bản đáp án (tên truy cập chỉ là chữ, chữ cái A-D là aria-hidden). */
export async function pickOption(page: Page, text: string) {
  await page.getByRole("button", { name: new RegExp(`^${escapeRe(text)}$`) }).click();
}
export async function submitAnswer(page: Page, text: string) {
  await pickOption(page, text);
  await checkBtn(page).click();
}

/** Câu `choice` (g-001…) trả lời đúng ngay lần 1. */
export async function answerChoiceRight(page: Page, q: DataQuestion) {
  await submitAnswer(page, optionText(q, q.correctOptionId!));
}
/** Câu `choice` sai lần 1 (nút "Thử lại" hiện), rồi bấm Thử lại. */
export async function answerChoiceWrongThenRetry(page: Page, q: DataQuestion) {
  const wrong = q.options!.find((o) => o.id !== q.correctOptionId)!;
  await submitAnswer(page, wrong.textEn!);
  await expect(retryBtn(page)).toBeVisible();
  await retryBtn(page).click();
}

/** Dựng URL/nhãn của mục thẻ: số câu → tên nút truy cập. */
export const reviewNowName = (n: number) => `Ôn ngay ${n} câu`;
export const reviewMoreName = (n: number) => `Ôn thêm ${n} câu`;
