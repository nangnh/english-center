// Logic đề thi thử thuần (không UI, không browser API). Dùng lại evaluate() của scoring.
import type { Answer, Question } from "@/types";
import { CORRECT_SCORE, evaluate } from "./scoring";
import { stableShuffle } from "./shuffle";
import { ENCOURAGEMENTS } from "./encouragements";

/** Cấu hình đề thi thử, luôn truyền qua tham số. */
export interface MockExamConfig {
  questionCount: number;
  durationSeconds: number;
  /** Số lần làm tốt nhất được giữ lại (dùng ở mockExamStorage). */
  bestKeep: number;
}

/**
 * MẶC ĐỊNH ĐỀ XUẤT, CHƯA ĐƯỢC NGƯỜI DÙNG CHỐT (20 câu / 15 phút / 5 lần tốt nhất).
 * Chỉ là giá trị khởi điểm; nơi gọi nên truyền cấu hình đã chốt.
 */
export const PROPOSED_MOCK_EXAM_CONFIG: MockExamConfig = {
  questionCount: 20,
  durationSeconds: 15 * 60,
  bestKeep: 5,
};

export type MockExamSubmitReason = "manual" | "timeout";

export interface MockExamEvaluation {
  correct: boolean;
  score: number;
}

export interface MockExamState {
  id: string;
  questionIds: string[];
  answersById: Record<string, Answer>;
  evaluationsById: Record<string, MockExamEvaluation>;
  startedAtMs: number;
  deadlineMs: number;
  endedAtMs?: number;
  status: "playing" | "submitted";
  submitReason?: MockExamSubmitReason;
}

export interface MockExamSummary {
  totalQuestions: number;
  answered: number;
  correct: number;
  score: number; // chỉ cộng câu đúng, không trừ điểm
  maxScore: number; // điểm tối đa của cả đề
  timeMs: number;
  submitReason: MockExamSubmitReason;
}

export interface MockExamComparison {
  isNewBest: boolean;
  previousBestScore: number | null;
  /** score - previousBestScore; null nếu chưa có lần trước. */
  diff: number | null;
}

export interface CreateMockExamInput {
  id: string;
  questionIds: string[];
  nowMs: number;
  config?: Partial<MockExamConfig>;
}

export function resolveConfig(config?: Partial<MockExamConfig>): MockExamConfig {
  const c = { ...PROPOSED_MOCK_EXAM_CONFIG, ...config };
  const pos = (n: number, fallback: number) =>
    Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
  return {
    questionCount: pos(c.questionCount, PROPOSED_MOCK_EXAM_CONFIG.questionCount),
    durationSeconds: pos(c.durationSeconds, PROPOSED_MOCK_EXAM_CONFIG.durationSeconds),
    bestKeep: pos(c.bestKeep, PROPOSED_MOCK_EXAM_CONFIG.bestKeep),
  };
}

/** Khởi tạo đề: lấy tối đa questionCount câu đầu của questionIds (đã được chọn/xáo bên ngoài). */
export function createMockExam(input: CreateMockExamInput): MockExamState {
  const cfg = resolveConfig(input.config);
  return {
    id: input.id,
    questionIds: input.questionIds.slice(0, cfg.questionCount),
    answersById: {},
    evaluationsById: {},
    startedAtMs: input.nowMs,
    deadlineMs: input.nowMs + cfg.durationSeconds * 1000,
    status: "playing",
  };
}

/** Thời gian còn lại (ms), không âm. Sau khi nộp: đóng băng tại thời điểm nộp. */
export function remainingMs(state: MockExamState, nowMs: number): number {
  const at = state.status === "submitted" ? state.endedAtMs ?? nowMs : nowMs;
  return Math.max(0, state.deadlineMs - at);
}

export function isExpired(state: MockExamState, nowMs: number): boolean {
  return nowMs >= state.deadlineMs;
}

/** Ghi câu trả lời và chấm ngay. Bỏ qua nếu đã nộp, câu không thuộc đề, hoặc đã hết giờ. */
export function answerQuestion(
  state: MockExamState,
  question: Question,
  answer: Answer,
  nowMs: number
): MockExamState {
  if (state.status !== "playing") return state;
  if (!state.questionIds.includes(question.id)) return state;
  if (isExpired(state, nowMs)) return submitMockExam(state, nowMs, "timeout");
  const ev = evaluate(question, answer);
  return {
    ...state,
    answersById: { ...state.answersById, [question.id]: answer },
    evaluationsById: {
      ...state.evaluationsById,
      [question.id]: { correct: ev.correct, score: ev.score },
    },
  };
}

/** Nộp bài. Với "timeout", thời điểm nộp tính đúng bằng deadline. */
export function submitMockExam(
  state: MockExamState,
  nowMs: number,
  reason: MockExamSubmitReason = "manual"
): MockExamState {
  if (state.status === "submitted") return state;
  // Nộp thủ công khi đã quá deadline (vd hộp thoại mở qua giờ) vẫn tính là hết giờ.
  const effective: MockExamSubmitReason = isExpired(state, nowMs) ? "timeout" : reason;
  const endedAtMs = effective === "timeout" ? Math.min(nowMs, state.deadlineMs) : nowMs;
  return { ...state, status: "submitted", submitReason: effective, endedAtMs };
}

/** Gọi định kỳ từ UI: tự nộp khi hết giờ. */
export function tickMockExam(state: MockExamState, nowMs: number): MockExamState {
  if (state.status === "playing" && isExpired(state, nowMs)) {
    return submitMockExam(state, nowMs, "timeout");
  }
  return state;
}

/** Tổng kết. Câu chưa làm tính 0 điểm, không trừ điểm. */
export function summarizeMockExam(state: MockExamState): MockExamSummary {
  const evals = Object.values(state.evaluationsById);
  const endedAt = state.endedAtMs ?? state.startedAtMs;
  return {
    totalQuestions: state.questionIds.length,
    answered: Object.keys(state.answersById).length,
    correct: evals.filter((e) => e.correct).length,
    score: evals.reduce((sum, e) => sum + e.score, 0),
    maxScore: state.questionIds.length * CORRECT_SCORE,
    timeMs: Math.max(0, endedAt - state.startedAtMs),
    submitReason: state.submitReason ?? "manual",
  };
}

/** So với điểm tốt nhất trước đó (truyền null nếu chưa có). Bằng điểm thì không tính kỷ lục mới. */
export function compareToBest(
  summary: Pick<MockExamSummary, "score">,
  previousBestScore: number | null
): MockExamComparison {
  if (previousBestScore === null) {
    return { isNewBest: true, previousBestScore: null, diff: null };
  }
  return {
    isNewBest: summary.score > previousBestScore,
    previousBestScore,
    diff: summary.score - previousBestScore,
  };
}

/**
 * Chọn câu xoay vòng theo dạng (round-robin) để đề có nhiều dạng, rồi xáo ổn định theo seed.
 * Trong mỗi dạng, thứ tự câu cũng xáo theo seed.
 */
export function pickMockQuestions<T extends { kind: string }>(
  pool: T[],
  count: number,
  seed: string
): T[] {
  const groups = new Map<string, T[]>();
  for (const q of stableShuffle(pool, `${seed}-pool`)) {
    const g = groups.get(q.kind);
    if (g) g.push(q);
    else groups.set(q.kind, [q]);
  }
  const lists = stableShuffle([...groups.values()], `${seed}-kinds`);
  const picked: T[] = [];
  for (let round = 0; picked.length < count; round += 1) {
    let added = false;
    for (const list of lists) {
      if (round < list.length && picked.length < count) {
        picked.push(list[round]);
        added = true;
      }
    }
    if (!added) break;
  }
  return stableShuffle(picked, `${seed}-order`);
}

/** Lời khen tiếng Anh theo tỉ lệ điểm. Không khen quá mức khi điểm thấp. */
export function mockEncouragement(ratio: number): string {
  if (ratio >= 0.8) return ENCOURAGEMENTS[2];
  if (ratio >= 0.5) return "Good job! Keep going!";
  return "Nice try! Let's practice more.";
}
