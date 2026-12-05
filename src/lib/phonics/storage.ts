// Lưu kết quả tốt nhất của "Luyện âm" bằng KHÓA RIÊNG (S-1 = b), tách khỏi tiến bộ học.
// Không đọc/ghi khóa tiến bộ hay khóa khác. Đọc/ghi không ném lỗi (REQ-7).
import { createMemoryStore, getLocalStorageSafe, type KeyValueStore } from "@/lib/storage";
import type { PhonicsStars } from "./session";

export const PHONICS_STORAGE_KEY = "english-garden:phonics:v1";
export const PHONICS_SCHEMA_VERSION = 1 as const;

export type PhonicsStorageMode = "persistent" | "memory";

/** Kết quả tốt nhất của một bài. */
export interface PhonicsBest {
  stars: PhonicsStars;
  correct: number;
  total: number;
  achievedAtMs: number;
}

export interface PhonicsStore {
  schemaVersion: typeof PHONICS_SCHEMA_VERSION;
  /** Theo lessonId (vd "lesson-01"). */
  best: Record<string, PhonicsBest>;
}

export interface PhonicsLoadResult {
  store: PhonicsStore;
  mode: PhonicsStorageMode;
  /** true nếu dữ liệu hỏng/sai version/có mục sai kiểu và đã bỏ qua an toàn. */
  recovered: boolean;
  /** Thông báo tiếng Việt cho phụ huynh (khi dùng bộ nhớ tạm hoặc đã phục hồi). */
  message?: string;
}

export interface PhonicsResultInput {
  lessonId: string;
  stars: PhonicsStars;
  correct: number;
  total: number;
  achievedAtMs: number;
}

export interface SavePhonicsResult {
  store: PhonicsStore;
  isNewBest: boolean;
  mode: PhonicsStorageMode;
}

const MEMORY_MESSAGE =
  "Trình duyệt không cho lưu dữ liệu. Kết quả luyện âm chỉ giữ tạm trong phiên này.";
const RECOVERED_MESSAGE =
  "Dữ liệu luyện âm bị hỏng nên đã khởi tạo lại an toàn. Tiến bộ học không bị ảnh hưởng.";

// Bộ nhớ tạm dùng chung trong phiên khi không có localStorage hoặc ghi/đọc lỗi.
let sessionMemory: KeyValueStore | null = null;
function memoryStore(): KeyValueStore {
  if (!sessionMemory) sessionMemory = createMemoryStore();
  return sessionMemory;
}

/** Chọn nơi lưu: localStorage nếu dùng được, ngược lại bộ nhớ tạm của phiên. */
export function resolvePhonicsKeyValueStore(
  kv: KeyValueStore | null = getLocalStorageSafe()
): { kv: KeyValueStore; mode: PhonicsStorageMode } {
  return kv ? { kv, mode: "persistent" } : { kv: memoryStore(), mode: "memory" };
}

export function createEmptyPhonicsStore(): PhonicsStore {
  return { schemaVersion: PHONICS_SCHEMA_VERSION, best: {} };
}

const isNonNegInt = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0;

const isStars = (v: unknown): v is PhonicsStars => v === 1 || v === 2 || v === 3;

const isLessonKey = (k: string): boolean => k.trim().length > 0 && k.length <= 64;

function isValidBest(v: unknown): v is PhonicsBest {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const r = v as Partial<PhonicsBest>;
  return (
    isStars(r.stars) &&
    isNonNegInt(r.correct) &&
    isNonNegInt(r.total) &&
    r.total > 0 &&
    r.correct <= r.total &&
    typeof r.achievedAtMs === "number" &&
    Number.isFinite(r.achievedAtMs) &&
    r.achievedAtMs >= 0
  );
}

/** Kiểm từng mục; trả store sạch và cờ có bỏ mục nào không. */
function sanitize(parsed: unknown): { store: PhonicsStore; dropped: boolean } | null {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const p = parsed as { schemaVersion?: unknown; best?: unknown };
  if (p.schemaVersion !== PHONICS_SCHEMA_VERSION) return null;
  if (!p.best || typeof p.best !== "object" || Array.isArray(p.best)) return null;

  const store = createEmptyPhonicsStore();
  let dropped = false;
  for (const [lessonId, rec] of Object.entries(p.best as Record<string, unknown>)) {
    if (isLessonKey(lessonId) && isValidBest(rec)) {
      store.best[lessonId] = {
        stars: rec.stars,
        correct: rec.correct,
        total: rec.total,
        achievedAtMs: rec.achievedAtMs,
      };
    } else {
      dropped = true;
    }
  }
  return { store, dropped };
}

function readSessionMemory(): string | null {
  try {
    return sessionMemory?.getItem(PHONICS_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

function fromRaw(raw: string | null, mode: PhonicsStorageMode): PhonicsLoadResult {
  const memoryMsg = mode === "memory" ? MEMORY_MESSAGE : undefined;
  if (raw === null) {
    return { store: createEmptyPhonicsStore(), mode, recovered: false, message: memoryMsg };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { store: createEmptyPhonicsStore(), mode, recovered: true, message: RECOVERED_MESSAGE };
  }
  const clean = sanitize(parsed);
  if (!clean) {
    return { store: createEmptyPhonicsStore(), mode, recovered: true, message: RECOVERED_MESSAGE };
  }
  return {
    store: clean.store,
    mode,
    recovered: clean.dropped,
    message: clean.dropped ? RECOVERED_MESSAGE : memoryMsg,
  };
}

/**
 * Nạp kết quả luyện âm. Không bao giờ ném lỗi:
 * - kv null -> bộ nhớ tạm của phiên, mode "memory".
 * - trước đó ghi lỗi nên bộ nhớ tạm đang giữ khóa -> đọc bản tạm, mode "memory".
 * - đọc lỗi -> đọc bản tạm (mặc định nếu trống), mode "memory".
 * - JSON hỏng / sai version / mục sai kiểu -> mặc định (hoặc bỏ mục lỗi), recovered=true.
 */
export function loadPhonicsStore(kv: KeyValueStore | null): PhonicsLoadResult {
  const { kv: target, mode } = resolvePhonicsKeyValueStore(kv);

  if (mode === "persistent") {
    const memRaw = readSessionMemory();
    if (memRaw !== null) return fromRaw(memRaw, "memory");
  }

  let raw: string | null;
  try {
    raw = target.getItem(PHONICS_STORAGE_KEY);
  } catch {
    return fromRaw(readSessionMemory(), "memory");
  }
  return fromRaw(raw, mode);
}

/** Ghi toàn bộ store. Trả mode thực tế (rơi về "memory" nếu ghi lỗi). */
export function savePhonicsStore(
  kv: KeyValueStore | null,
  store: PhonicsStore
): PhonicsStorageMode {
  const { kv: target, mode } = resolvePhonicsKeyValueStore(kv);
  const json = JSON.stringify(store);
  try {
    target.setItem(PHONICS_STORAGE_KEY, json);
    if (mode === "persistent") {
      try {
        sessionMemory?.removeItem(PHONICS_STORAGE_KEY);
      } catch {
        // bỏ qua
      }
    }
    return mode;
  } catch {
    try {
      memoryStore().setItem(PHONICS_STORAGE_KEY, json);
    } catch {
      // bỏ qua
    }
    return "memory";
  }
}

/** Kết quả tốt nhất của một bài, hoặc null. */
export function getPhonicsBest(store: PhonicsStore, lessonId: string): PhonicsBest | null {
  return Object.prototype.hasOwnProperty.call(store.best, lessonId)
    ? (store.best[lessonId] ?? null)
    : null;
}

/** Tốt hơn khi sao cao hơn; hòa sao thì đúng nhiều hơn. */
export function isBetterPhonicsResult(
  prev: Pick<PhonicsBest, "stars" | "correct"> | null,
  next: Pick<PhonicsBest, "stars" | "correct">
): boolean {
  if (!prev) return true;
  if (next.stars !== prev.stars) return next.stars > prev.stars;
  return next.correct > prev.correct;
}

/** Lưu kết quả một lượt; chỉ ghi khi là kết quả tốt nhất mới. Không ném lỗi. */
export function savePhonicsResult(
  kv: KeyValueStore | null,
  result: PhonicsResultInput
): SavePhonicsResult {
  const loaded = loadPhonicsStore(kv);
  const candidate: PhonicsBest = {
    stars: result.stars,
    correct: result.correct,
    total: result.total,
    achievedAtMs: result.achievedAtMs,
  };
  if (!isLessonKey(result.lessonId) || !isValidBest(candidate)) {
    return { store: loaded.store, isNewBest: false, mode: loaded.mode };
  }
  const prev = getPhonicsBest(loaded.store, result.lessonId);
  if (!isBetterPhonicsResult(prev, candidate)) {
    return { store: loaded.store, isNewBest: false, mode: loaded.mode };
  }
  const store: PhonicsStore = {
    schemaVersion: PHONICS_SCHEMA_VERSION,
    best: { ...loaded.store.best, [result.lessonId]: candidate },
  };
  const mode = savePhonicsStore(kv, store);
  return { store, isNewBest: true, mode: loaded.mode === "memory" ? "memory" : mode };
}

/** Xóa dữ liệu luyện âm (nút xóa dữ liệu ở Tiến bộ, S-3). Không chạm khóa khác. */
export function clearPhonicsStore(kv: KeyValueStore | null): PhonicsStore {
  if (kv) {
    try {
      kv.removeItem(PHONICS_STORAGE_KEY);
    } catch {
      // bỏ qua
    }
  }
  try {
    sessionMemory?.removeItem(PHONICS_STORAGE_KEY);
  } catch {
    // bỏ qua
  }
  return createEmptyPhonicsStore();
}
