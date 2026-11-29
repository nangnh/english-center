// Lưu kết quả đề thi thử bằng KHÓA RIÊNG, tách khỏi 'english-garden:progress:v1'.
// Không đụng schema tiến bộ chính. Đọc/ghi không ném lỗi.
import { resolveConfig, type MockExamConfig, type MockExamSummary } from "./mockExam";
import type { KeyValueStore } from "./storage";

export const MOCK_EXAM_STORAGE_KEY = "english-garden:mock-exam:v1";
export const MOCK_EXAM_SCHEMA_VERSION = 1 as const;

export interface MockExamResult {
  id: string;
  score: number;
  maxScore: number;
  correct: number;
  answered: number;
  totalQuestions: number;
  timeMs: number;
  submitReason: "manual" | "timeout";
  achievedAtMs: number;
}

export interface MockExamStore {
  schemaVersion: typeof MOCK_EXAM_SCHEMA_VERSION;
  /** Các lần tốt nhất, điểm cao trước, hòa điểm thì thời gian ngắn hơn trước. */
  best: MockExamResult[];
}

export interface MockExamLoadResult {
  data: MockExamStore;
  recovered: boolean; // true nếu dữ liệu hỏng/không hỗ trợ và đã về mặc định
}

export function createEmptyMockExamStore(): MockExamStore {
  return { schemaVersion: MOCK_EXAM_SCHEMA_VERSION, best: [] };
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function isValidResult(v: unknown): v is MockExamResult {
  if (!v || typeof v !== "object") return false;
  const r = v as Partial<MockExamResult>;
  return (
    typeof r.id === "string" &&
    isNum(r.score) &&
    isNum(r.maxScore) &&
    isNum(r.correct) &&
    isNum(r.answered) &&
    isNum(r.totalQuestions) &&
    isNum(r.timeMs) &&
    (r.submitReason === "manual" || r.submitReason === "timeout") &&
    isNum(r.achievedAtMs)
  );
}

function rank(a: MockExamResult, b: MockExamResult): number {
  return b.score - a.score || a.timeMs - b.timeMs || a.achievedAtMs - b.achievedAtMs;
}

/** Đọc an toàn: thiếu/hỏng/sai version -> rỗng; bỏ qua từng mục lỗi. */
export function loadMockExamStore(store: KeyValueStore | null): MockExamLoadResult {
  if (!store) return { data: createEmptyMockExamStore(), recovered: false };
  let raw: string | null;
  try {
    raw = store.getItem(MOCK_EXAM_STORAGE_KEY);
  } catch {
    return { data: createEmptyMockExamStore(), recovered: false };
  }
  if (raw === null) return { data: createEmptyMockExamStore(), recovered: false };
  try {
    const parsed = JSON.parse(raw) as Partial<MockExamStore> | null;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      parsed.schemaVersion !== MOCK_EXAM_SCHEMA_VERSION ||
      !Array.isArray(parsed.best)
    ) {
      return { data: createEmptyMockExamStore(), recovered: true };
    }
    const best = parsed.best.filter(isValidResult).sort(rank);
    return {
      data: { schemaVersion: MOCK_EXAM_SCHEMA_VERSION, best },
      recovered: best.length !== parsed.best.length,
    };
  } catch {
    return { data: createEmptyMockExamStore(), recovered: true };
  }
}

/** Ghi dữ liệu. Trả true nếu ghi được, false nếu lỗi (quota/bị chặn). */
export function saveMockExamStore(store: KeyValueStore | null, data: MockExamStore): boolean {
  if (!store) return false;
  try {
    store.setItem(MOCK_EXAM_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** Xóa kết quả thi thử (nút xóa dữ liệu của phụ huynh). Trả true nếu xóa được. */
export function clearMockExamStore(store: KeyValueStore | null): boolean {
  if (!store) return false;
  try {
    store.removeItem(MOCK_EXAM_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Điểm tốt nhất hiện có, hoặc null. */
export function getBestScore(data: MockExamStore): number | null {
  return data.best.length > 0 ? data.best[0].score : null;
}

/** Thêm kết quả (thuần), giữ tối đa bestKeep lần tốt nhất. */
export function addMockExamResult(
  data: MockExamStore,
  summary: MockExamSummary,
  meta: { id: string; achievedAtMs: number },
  config?: Partial<MockExamConfig>
): MockExamStore {
  const { bestKeep } = resolveConfig(config);
  const result: MockExamResult = {
    id: meta.id,
    score: summary.score,
    maxScore: summary.maxScore,
    correct: summary.correct,
    answered: summary.answered,
    totalQuestions: summary.totalQuestions,
    timeMs: summary.timeMs,
    submitReason: summary.submitReason,
    achievedAtMs: meta.achievedAtMs,
  };
  const best = [result, ...data.best.filter((r) => r.id !== meta.id)]
    .sort(rank)
    .slice(0, bestKeep);
  return { schemaVersion: MOCK_EXAM_SCHEMA_VERSION, best };
}
