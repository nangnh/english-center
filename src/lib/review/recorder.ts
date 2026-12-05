// Cầu nối thuần cho các điểm móc ghi Sổ ôn tập (run 2026-12-05-daily-review, T-5).
// Chỉ đọc trạng thái do engine/mockExam tạo ra; không đổi engine.ts, session.ts, mockExam.ts.
// Không đọc đồng hồ, không đọc/ghi bộ nhớ trình duyệt, không phát âm thanh: nơi gọi tự ghi sổ qua storage.ts.
import type { Answer, Attempt, PlayMode, Question } from "@/types";
import type { ReviewOutcome, StudyActivity } from "@/types/review";
import type { MockExamState } from "@/lib/mockExam";
import { isLessonRoundId } from "@/lib/engine";

type AttemptGrading = Pick<Attempt, "evaluationsById" | "retryIds">;

/**
 * Kết quả lần thử đầu của câu `qid` khi engine chuyển `prev` → `next` sau một lần nộp (P-1, P-8).
 * - 'wrong': lần nộp này sai lần 1 (engine chưa chấm, `qid` vừa vào retryIds).
 * - 'first-correct': lần nộp này được chấm đúng và trước đó `qid` chưa từng sai.
 * - null: không có gì mới để ghi (lần chấm thứ 2, nộp trùng bị bỏ qua, câu đã chấm…),
 *   để một câu không bị đếm hai lần.
 */
export function firstTryOutcome(
  prev: AttemptGrading,
  next: AttemptGrading,
  qid: string,
): ReviewOutcome | null {
  const prevRetry = prev.retryIds ?? [];
  const nextRetry = next.retryIds ?? [];
  const wasRetry = prevRetry.includes(qid);
  const prevEval = prev.evaluationsById[qid];
  const nextEval = next.evaluationsById[qid];

  if (!wasRetry && !prevEval && !nextEval && nextRetry.includes(qid)) return "wrong";
  if (!wasRetry && !prevEval && nextEval?.correct === true) return "first-correct";
  return null;
}

/**
 * Câu nối cặp: id các cặp nối sai trong `answer` (leftPairId → rightPairId khác chính nó,
 * hoặc chưa nối). Không phải câu nối cặp, đáp án khác dạng hoặc không tìm được cặp sai
 * → undefined (targetOf khi đó lấy cả 3 cặp).
 */
export function matchingWrongPairs(
  question: Question,
  answer: Answer | undefined,
): string[] | undefined {
  if (question.kind !== "matching" || answer?.kind !== "matching") return undefined;
  const wrong = question.pairs.filter((p) => answer.links[p.id] !== p.id).map((p) => p.id);
  return wrong.length > 0 ? wrong : undefined;
}

/**
 * Đề thi thử đã nộp: id các câu đã trả lời mà bị chấm sai, theo thứ tự đề (P-2).
 * Câu bỏ trống (không có trong answersById) không ghi, kể cả khi nộp do hết giờ.
 */
export function mockExamWrongIds(
  state: Pick<MockExamState, "questionIds" | "answersById" | "evaluationsById">,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of state.questionIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    if (!Object.prototype.hasOwnProperty.call(state.answersById, id)) continue;
    const ev = state.evaluationsById[id];
    if (ev && !ev.correct) out.push(id);
  }
  return out;
}

/**
 * Hoạt động tính một ngày học khi kết thúc lượt ở PlayClient (P-14):
 * vòng bài học `lesson-NN` (chế độ vòng) → 'lesson-round';
 * luyện nhanh theo bài `quick-lesson-NN` → 'quick-lesson'; còn lại (vòng thi `round-N`,
 * luyện nhanh theo chủ đề…) → null. Lượt ôn và Luyện âm ghi ở nơi gọi riêng.
 */
export function studyActivityFor(
  param: string,
  mode: PlayMode,
): Extract<StudyActivity, "lesson-round" | "quick-lesson"> | null {
  if (mode === "round" && isLessonRoundId(param)) return "lesson-round";
  if (mode === "quick" && param.startsWith("quick-") && isLessonRoundId(param.slice("quick-".length))) {
    return "quick-lesson";
  }
  return null;
}
