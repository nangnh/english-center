// Lưu Sổ ôn tập và chuỗi ngày học bằng KHÓA RIÊNG 'english-garden:review:v1' (S-1),
// tách khỏi tiến bộ học. Không đọc/ghi khóa khác. Đọc/ghi không ném lỗi (REQ-8, REQ-10).
// Mỗi lần ghi đọc lại khóa mới nhất rồi mới áp thay đổi (updateReviewStore, S-4).
// Theo mẫu src/lib/phonics/storage.ts và src/lib/games/storage.ts.
import { createMemoryStore, getLocalStorageSafe, type KeyValueStore } from "@/lib/storage";
import type { DayKey, ReviewEntry, ReviewStore, StreakState } from "@/types/review";
import { MAX_ENTRIES, MAX_WRONG } from "./book";
import { isDayKey } from "./day";
import { MAX_STUDY_DAYS } from "./streak";

export const REVIEW_STORAGE_KEY = "english-garden:review:v1";
export const REVIEW_SCHEMA_VERSION = 1 as const;

export type ReviewStorageMode = "persistent" | "memory";

export interface ReviewLoadResult {
  store: ReviewStore;
  mode: ReviewStorageMode;
  /** true nếu dữ liệu hỏng/sai version/có mục sai kiểu và đã bỏ qua an toàn. */
  recovered: boolean;
  /** Thông báo tiếng Việt cho phụ huynh (khi dùng bộ nhớ tạm hoặc đã phục hồi). */
  message?: string;
}

export interface ReviewUpdateResult {
  store: ReviewStore;
  mode: ReviewStorageMode;
}

const MEMORY_MESSAGE =
  "Trình duyệt không cho lưu dữ liệu. Sổ ôn tập chỉ giữ tạm trong phiên này.";
const RECOVERED_MESSAGE =
  "Dữ liệu sổ ôn tập bị hỏng nên đã khởi tạo lại an toàn. Tiến bộ học không bị ảnh hưởng.";

// Bộ nhớ tạm dùng chung trong phiên khi không có localStorage hoặc ghi/đọc lỗi.
let sessionMemory: KeyValueStore | null = null;
function memoryStore(): KeyValueStore {
  if (!sessionMemory) sessionMemory = createMemoryStore();
  return sessionMemory;
}

/** Chọn nơi lưu: localStorage nếu dùng được, ngược lại bộ nhớ tạm của phiên. */
export function resolveReviewKeyValueStore(
  kv: KeyValueStore | null = getLocalStorageSafe(),
): { kv: KeyValueStore; mode: ReviewStorageMode } {
  return kv ? { kv, mode: "persistent" } : { kv: memoryStore(), mode: "memory" };
}

export function createEmptyReviewStore(): ReviewStore {
  return {
    schemaVersion: REVIEW_SCHEMA_VERSION,
    entries: {},
    studyDays: [],
    streak: { lastDay: null, length: 0 },
    lastReviewDoneDay: null,
  };
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

const isTimeMs = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;

const isQuestionKey = (k: string): boolean => k.trim().length > 0 && k.length <= 128;

/** Trả mục sạch (bản sao) hoặc null nếu sai kiểu. */
function cleanEntry(v: unknown): ReviewEntry | null {
  if (!isPlainObject(v)) return null;
  const { wrongCount, firstWrongAtMs, lastWrongAtMs, lastWrongDay, correctDays } = v;
  if (
    typeof wrongCount !== "number" ||
    !Number.isInteger(wrongCount) ||
    wrongCount < 1 ||
    wrongCount > MAX_WRONG
  ) {
    return null;
  }
  if (!isTimeMs(firstWrongAtMs) || !isTimeMs(lastWrongAtMs)) return null;
  if (!isDayKey(lastWrongDay)) return null;
  if (!Array.isArray(correctDays) || !correctDays.every(isDayKey)) return null;

  const entry: ReviewEntry = {
    wrongCount,
    firstWrongAtMs,
    lastWrongAtMs,
    lastWrongDay,
    correctDays: Array.from(new Set(correctDays as DayKey[])).sort(),
  };
  if (v.lastReviewedAtMs !== undefined) {
    if (!isTimeMs(v.lastReviewedAtMs)) return null;
    entry.lastReviewedAtMs = v.lastReviewedAtMs;
  }
  if (v.focusPairIds !== undefined) {
    const f = v.focusPairIds;
    if (!Array.isArray(f) || !f.every((id) => typeof id === "string" && id.length > 0)) {
      return null;
    }
    entry.focusPairIds = Array.from(new Set(f as string[]));
  }
  return entry;
}

function cleanStreak(v: unknown): StreakState | null {
  if (!isPlainObject(v)) return null;
  const { lastDay, length } = v;
  if (typeof length !== "number" || !Number.isInteger(length) || length < 0) return null;
  if (lastDay === null) return { lastDay: null, length: 0 };
  if (!isDayKey(lastDay)) return null;
  return { lastDay, length };
}

/** Giữ tối đa MAX_ENTRIES mục có lần sai gần nhất mới nhất. */
function trimEntries(entries: Record<string, ReviewEntry>): Record<string, ReviewEntry> {
  const ids = Object.keys(entries);
  if (ids.length <= MAX_ENTRIES) return entries;
  const keep = ids
    .sort((a, b) => {
      const byTime = entries[b].lastWrongAtMs - entries[a].lastWrongAtMs;
      if (byTime !== 0) return byTime;
      return a < b ? -1 : a > b ? 1 : 0;
    })
    .slice(0, MAX_ENTRIES);
  const next: Record<string, ReviewEntry> = {};
  for (const id of keep) next[id] = entries[id];
  return next;
}

/**
 * Kiểm từng phần; trả store sạch và cờ có bỏ/sửa phần nào không.
 * null khi không phải object, sai schemaVersion hoặc entries không phải object.
 */
function sanitize(parsed: unknown): { store: ReviewStore; dropped: boolean } | null {
  if (!isPlainObject(parsed)) return null;
  if (parsed.schemaVersion !== REVIEW_SCHEMA_VERSION) return null;
  if (!isPlainObject(parsed.entries)) return null;

  const store = createEmptyReviewStore();
  let dropped = false;

  const entries: Record<string, ReviewEntry> = {};
  for (const [qid, rec] of Object.entries(parsed.entries)) {
    const entry = isQuestionKey(qid) ? cleanEntry(rec) : null;
    if (entry) entries[qid] = entry;
    else dropped = true;
  }
  store.entries = trimEntries(entries);
  if (Object.keys(store.entries).length !== Object.keys(entries).length) dropped = true;

  if (Array.isArray(parsed.studyDays)) {
    const valid = parsed.studyDays.filter(isDayKey);
    if (valid.length !== parsed.studyDays.length) dropped = true;
    const days = Array.from(new Set(valid)).sort();
    if (days.length > MAX_STUDY_DAYS) dropped = true;
    store.studyDays = days.slice(-MAX_STUDY_DAYS);
  } else if (parsed.studyDays !== undefined) {
    dropped = true;
  }

  if (parsed.streak !== undefined) {
    const streak = cleanStreak(parsed.streak);
    if (streak) store.streak = streak;
    else dropped = true;
  }

  const done = parsed.lastReviewDoneDay;
  if (done === null || done === undefined) store.lastReviewDoneDay = null;
  else if (isDayKey(done)) store.lastReviewDoneDay = done;
  else dropped = true;

  return { store, dropped };
}

function readSessionMemory(): string | null {
  try {
    return sessionMemory?.getItem(REVIEW_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

function fromRaw(raw: string | null, mode: ReviewStorageMode): ReviewLoadResult {
  const memoryMsg = mode === "memory" ? MEMORY_MESSAGE : undefined;
  if (raw === null) {
    return { store: createEmptyReviewStore(), mode, recovered: false, message: memoryMsg };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { store: createEmptyReviewStore(), mode, recovered: true, message: RECOVERED_MESSAGE };
  }
  const clean = sanitize(parsed);
  if (!clean) {
    return { store: createEmptyReviewStore(), mode, recovered: true, message: RECOVERED_MESSAGE };
  }
  return {
    store: clean.store,
    mode,
    recovered: clean.dropped,
    message: clean.dropped ? RECOVERED_MESSAGE : memoryMsg,
  };
}

/**
 * Nạp sổ ôn tập. Không bao giờ ném lỗi:
 * - kv null -> bộ nhớ tạm của phiên, mode "memory".
 * - trước đó ghi lỗi nên bộ nhớ tạm đang giữ khóa -> đọc bản tạm, mode "memory".
 * - đọc lỗi -> đọc bản tạm (mặc định nếu trống), mode "memory".
 * - JSON hỏng / sai version -> sổ rỗng, recovered=true; mục sai kiểu bị lọc, recovered=true.
 */
export function loadReviewStore(kv: KeyValueStore | null): ReviewLoadResult {
  const { kv: target, mode } = resolveReviewKeyValueStore(kv);

  if (mode === "persistent") {
    const memRaw = readSessionMemory();
    if (memRaw !== null) return fromRaw(memRaw, "memory");
  }

  let raw: string | null;
  try {
    raw = target.getItem(REVIEW_STORAGE_KEY);
  } catch {
    return fromRaw(readSessionMemory(), "memory");
  }
  return fromRaw(raw, mode);
}

/** Ghi toàn bộ sổ (đã làm sạch). Trả mode thực tế (rơi về "memory" nếu ghi lỗi). Không ném. */
export function saveReviewStore(kv: KeyValueStore | null, store: ReviewStore): ReviewStorageMode {
  const { kv: target, mode } = resolveReviewKeyValueStore(kv);
  const clean = sanitize(store)?.store ?? createEmptyReviewStore();
  const json = JSON.stringify(clean);
  try {
    target.setItem(REVIEW_STORAGE_KEY, json);
    if (mode === "persistent") {
      try {
        sessionMemory?.removeItem(REVIEW_STORAGE_KEY);
      } catch {
        // bỏ qua
      }
    }
    return mode;
  } catch {
    try {
      memoryStore().setItem(REVIEW_STORAGE_KEY, json);
    } catch {
      // bỏ qua
    }
    return "memory";
  }
}

/**
 * Đọc–gộp–ghi (S-4): đọc khóa mới nhất, áp `fn` (vd recordWrong, markStudyDay) rồi ghi.
 * `fn` trả cùng tham chiếu thì không ghi. Không ném lỗi; `fn` ném thì giữ nguyên sổ.
 */
export function updateReviewStore(
  kv: KeyValueStore | null,
  fn: (store: ReviewStore) => ReviewStore,
): ReviewUpdateResult {
  const loaded = loadReviewStore(kv);
  let next: ReviewStore;
  try {
    next = fn(loaded.store);
  } catch {
    return { store: loaded.store, mode: loaded.mode };
  }
  if (next === loaded.store) return { store: loaded.store, mode: loaded.mode };
  const clean = sanitize(next)?.store ?? loaded.store;
  const mode = saveReviewStore(kv, clean);
  return { store: clean, mode: loaded.mode === "memory" ? "memory" : mode };
}

/** Xóa sổ ôn tập và chuỗi (nút xóa dữ liệu, S-6). Không chạm khóa khác. */
export function clearReviewStore(kv: KeyValueStore | null): ReviewStore {
  if (kv) {
    try {
      kv.removeItem(REVIEW_STORAGE_KEY);
    } catch {
      // bỏ qua
    }
  }
  try {
    sessionMemory?.removeItem(REVIEW_STORAGE_KEY);
  } catch {
    // bỏ qua
  }
  return createEmptyReviewStore();
}
