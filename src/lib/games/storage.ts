// Lưu kỷ lục Góc chơi bằng KHÓA RIÊNG (S-1), tách khỏi tiến bộ học.
// Không đọc/ghi khóa tiến bộ; kết quả trò chơi không đổi điểm vòng, mở khóa, lịch sử (REQ-16).
// Kỷ lục theo trò × lựa chọn bài, so bằng điểm rồi số đúng (S-2). Đọc/ghi không ném lỗi.
import {
  GAME_IDS,
  isGameId,
  isLessonSelection,
  type GameId,
  type GameRecord,
  type LessonSelection,
} from "@/types/games";
import { createMemoryStore, getLocalStorageSafe, type KeyValueStore } from "@/lib/storage";
import { isNewRecord, starsFor } from "./scoring";

export const GAMES_STORAGE_KEY = "english-garden:games:v1";
export const GAMES_SCHEMA_VERSION = 1 as const;

export type GamesStorageMode = "persistent" | "memory";

/** Kỷ lục của từng trò, theo lựa chọn bài (lesson-NN hoặc "mix"). */
export type GameBestBySelection = Partial<Record<LessonSelection, GameRecord>>;

export interface GamesStore {
  schemaVersion: typeof GAMES_SCHEMA_VERSION;
  best: Record<GameId, GameBestBySelection>;
}

export interface GamesLoadResult {
  store: GamesStore;
  mode: GamesStorageMode;
  /** true nếu dữ liệu hỏng/sai version/có mục sai kiểu và đã bỏ qua an toàn. */
  recovered: boolean;
  /** Thông báo tiếng Việt cho phụ huynh (khi dùng bộ nhớ tạm hoặc đã phục hồi). */
  message?: string;
}

/** Kết quả một lượt cần lưu. Sao tính bằng starsFor nếu không truyền. */
export interface GameResultInput {
  game: GameId;
  selection: LessonSelection;
  score: number;
  correct: number;
  achievedAtMs: number;
  stars?: 1 | 2 | 3;
}

export interface SaveGameResult {
  store: GamesStore;
  isNewRecord: boolean;
  mode: GamesStorageMode;
}

const MEMORY_MESSAGE =
  "Trình duyệt không cho lưu dữ liệu. Kỷ lục trò chơi chỉ giữ tạm trong phiên này.";
const RECOVERED_MESSAGE =
  "Dữ liệu kỷ lục trò chơi bị hỏng nên đã khởi tạo lại an toàn. Tiến bộ học không bị ảnh hưởng.";

// Bộ nhớ tạm dùng chung trong phiên khi không có localStorage, để kỷ lục còn giữa các màn.
let sessionMemory: KeyValueStore | null = null;
function memoryStore(): KeyValueStore {
  if (!sessionMemory) sessionMemory = createMemoryStore();
  return sessionMemory;
}

/** Chọn nơi lưu: localStorage nếu dùng được, ngược lại bộ nhớ tạm của phiên. */
export function resolveGamesKeyValueStore(
  kv: KeyValueStore | null = getLocalStorageSafe()
): { kv: KeyValueStore; mode: GamesStorageMode } {
  return kv ? { kv, mode: "persistent" } : { kv: memoryStore(), mode: "memory" };
}

export function createEmptyGamesStore(): GamesStore {
  const best = {} as Record<GameId, GameBestBySelection>;
  for (const id of GAME_IDS) best[id] = {};
  return { schemaVersion: GAMES_SCHEMA_VERSION, best };
}

const isNonNegNum = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;

function isValidRecord(v: unknown, game: GameId, selection: string): v is GameRecord {
  if (!v || typeof v !== "object") return false;
  const r = v as Partial<GameRecord>;
  return (
    r.game === game &&
    r.selection === selection &&
    isLessonSelection(r.selection) &&
    isNonNegNum(r.score) &&
    isNonNegNum(r.correct) &&
    (r.stars === 1 || r.stars === 2 || r.stars === 3) &&
    isNonNegNum(r.achievedAtMs)
  );
}

/** Kiểm từng mục; trả store sạch và cờ có bỏ mục nào không. */
function sanitize(parsed: unknown): { store: GamesStore; dropped: boolean } | null {
  if (!parsed || typeof parsed !== "object") return null;
  const p = parsed as { schemaVersion?: unknown; best?: unknown };
  if (p.schemaVersion !== GAMES_SCHEMA_VERSION) return null;
  if (!p.best || typeof p.best !== "object" || Array.isArray(p.best)) return null;

  const store = createEmptyGamesStore();
  let dropped = false;
  for (const [gameKey, bySel] of Object.entries(p.best as Record<string, unknown>)) {
    if (!isGameId(gameKey) || !bySel || typeof bySel !== "object" || Array.isArray(bySel)) {
      dropped = true;
      continue;
    }
    for (const [selKey, rec] of Object.entries(bySel as Record<string, unknown>)) {
      if (isLessonSelection(selKey) && isValidRecord(rec, gameKey, selKey)) {
        store.best[gameKey][selKey] = rec;
      } else {
        dropped = true;
      }
    }
  }
  return { store, dropped };
}

/** Đọc khóa games trong bộ nhớ tạm của phiên (null nếu chưa có hoặc lỗi). */
function readSessionMemory(): string | null {
  try {
    return sessionMemory?.getItem(GAMES_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

/** Dựng kết quả nạp từ chuỗi thô (null = chưa có dữ liệu). */
function fromRaw(raw: string | null, mode: GamesStorageMode): GamesLoadResult {
  const memoryMsg = mode === "memory" ? MEMORY_MESSAGE : undefined;
  if (raw === null) {
    return { store: createEmptyGamesStore(), mode, recovered: false, message: memoryMsg };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { store: createEmptyGamesStore(), mode, recovered: true, message: RECOVERED_MESSAGE };
  }
  const clean = sanitize(parsed);
  if (!clean) {
    return { store: createEmptyGamesStore(), mode, recovered: true, message: RECOVERED_MESSAGE };
  }
  return {
    store: clean.store,
    mode,
    recovered: clean.dropped,
    message: clean.dropped ? RECOVERED_MESSAGE : memoryMsg,
  };
}

/**
 * Nạp kỷ lục. Không bao giờ ném lỗi:
 * - không có localStorage (kv null) -> bộ nhớ tạm của phiên, mode "memory".
 * - trước đó ghi lỗi (quota) nên bộ nhớ tạm đang giữ khóa games -> đọc bộ nhớ tạm,
 *   mode "memory" (CR-03: kỷ lục giữ được trong phiên).
 * - đọc lỗi -> đọc bộ nhớ tạm (mặc định nếu trống), mode "memory".
 * - JSON hỏng / sai version / mục sai kiểu -> mặc định (hoặc bỏ mục lỗi), recovered=true.
 */
export function loadGamesStore(kv: KeyValueStore | null): GamesLoadResult {
  const { kv: target, mode } = resolveGamesKeyValueStore(kv);

  if (mode === "persistent") {
    const memRaw = readSessionMemory();
    if (memRaw !== null) return fromRaw(memRaw, "memory");
  }

  let raw: string | null;
  try {
    raw = target.getItem(GAMES_STORAGE_KEY);
  } catch {
    return fromRaw(readSessionMemory(), "memory");
  }
  return fromRaw(raw, mode);
}

/** Ghi toàn bộ store. Trả mode thực tế (rơi về "memory" nếu ghi lỗi). */
export function saveGamesStore(kv: KeyValueStore | null, store: GamesStore): GamesStorageMode {
  const { kv: target, mode } = resolveGamesKeyValueStore(kv);
  const json = JSON.stringify(store);
  try {
    target.setItem(GAMES_STORAGE_KEY, json);
    if (mode === "persistent") {
      // Đã ghi được vào localStorage: bỏ bản tạm cũ để lần nạp sau đọc bản thật.
      try {
        sessionMemory?.removeItem(GAMES_STORAGE_KEY);
      } catch {
        // bỏ qua
      }
    }
    return mode;
  } catch {
    // Quota/bị chặn: giữ trong bộ nhớ tạm của phiên, không crash.
    try {
      memoryStore().setItem(GAMES_STORAGE_KEY, json);
    } catch {
      // bỏ qua
    }
    return "memory";
  }
}

/** Kỷ lục của một trò × lựa chọn bài, hoặc null. */
export function getGameRecord(
  store: GamesStore,
  game: GameId,
  selection: LessonSelection
): GameRecord | null {
  return store.best[game]?.[selection] ?? null;
}

/** Số sao cao nhất của một trò qua mọi lựa chọn bài (hiện trên trạm đường đua), 0 nếu chưa chơi. */
export function bestStarsForGame(store: GamesStore, game: GameId): 0 | 1 | 2 | 3 {
  let best: 0 | 1 | 2 | 3 = 0;
  for (const rec of Object.values(store.best[game] ?? {})) {
    if (rec && rec.stars > best) best = rec.stars;
  }
  return best;
}

/**
 * Lưu kết quả một lượt: đọc kỷ lục hiện có, so bằng isNewRecord (S-2),
 * chỉ ghi khi là kỷ lục mới. Không ném lỗi.
 */
export function saveGameResult(kv: KeyValueStore | null, result: GameResultInput): SaveGameResult {
  const loaded = loadGamesStore(kv);
  const prev = getGameRecord(loaded.store, result.game, result.selection);
  const score = isNonNegNum(result.score) ? result.score : 0;
  const correct = isNonNegNum(result.correct) ? result.correct : 0;
  const newRecord = isNewRecord(prev, { score, correct });
  if (!newRecord) {
    return { store: loaded.store, isNewRecord: false, mode: loaded.mode };
  }

  const record: GameRecord = {
    game: result.game,
    selection: result.selection,
    score,
    correct,
    stars: result.stars ?? starsFor(result.game, correct),
    achievedAtMs: isNonNegNum(result.achievedAtMs) ? result.achievedAtMs : 0,
  };
  const store: GamesStore = {
    schemaVersion: GAMES_SCHEMA_VERSION,
    best: {
      ...loaded.store.best,
      [result.game]: { ...loaded.store.best[result.game], [result.selection]: record },
    },
  };
  const mode = saveGamesStore(kv, store);
  return { store, isNewRecord: true, mode: loaded.mode === "memory" ? "memory" : mode };
}

/** Xóa kỷ lục trò chơi (nút xóa dữ liệu ở Tiến bộ, S-3). Không chạm khóa khác. */
export function clearGamesStore(kv: KeyValueStore | null): GamesStore {
  if (kv) {
    try {
      kv.removeItem(GAMES_STORAGE_KEY);
    } catch {
      // bỏ qua: vẫn trả về mặc định
    }
  }
  try {
    sessionMemory?.removeItem(GAMES_STORAGE_KEY);
  } catch {
    // bỏ qua
  }
  return createEmptyGamesStore();
}
