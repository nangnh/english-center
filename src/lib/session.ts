// Tạo lượt chơi từ dữ liệu (thuần, dùng chung client/test).
import type { Attempt, PlayMode, Question, Topic } from "@/types";
import {
  ALL_QUESTIONS,
  ROUNDS,
  QUESTIONS,
  getRound,
  getQuestionsByLesson,
  getQuestionsForRound,
} from "@/data";
import { createAttempt, isLessonRoundId } from "./engine";
import { pickQuickMixed } from "./quickPick";

export interface ResolvedPlay {
  mode: PlayMode;
  roundId?: string;
  topic?: Topic;
  questionIds: string[];
  titleVi: string;
}

/**
 * Giải mã tham số route thành cấu hình lượt:
 * - "round-3" -> vòng.
 * - "quick-animals" -> luyện nhanh 5 câu chủ đề animals.
 */
export function resolvePlayParam(param: string): ResolvedPlay | null {
  // Luyện nhanh theo bài: "quick-lesson-01" -> 5 câu từ bài (rỗng thì null).
  if (param.startsWith("quick-lesson-")) {
    const lessonRoundId = param.slice("quick-".length);
    if (!isLessonRoundId(lessonRoundId)) return null;
    const round = getRound(lessonRoundId);
    const lessonId = round?.lessonId ?? lessonRoundId;
    // Luyện nhanh theo bài không dùng dạng sentence-builder.
    const notSentence = (q: { kind: string }) => q.kind !== "sentence-builder";
    let pool = getQuestionsByLesson(lessonId).filter(notSentence);
    if (pool.length === 0) {
      pool = getQuestionsForRound(lessonRoundId).filter(notSentence);
    }
    if (pool.length === 0) return null;
    return {
      mode: "quick",
      questionIds: pickQuickMixed(pool, 5, param),
      titleVi: round?.titleVi ?? "Luyện nhanh",
    };
  }

  if (param.startsWith("quick-")) {
    const topic = param.slice("quick-".length) as Topic;
    const pool = QUESTIONS.filter((q) => q.topic === topic);
    if (pool.length === 0) return null;
    // Trộn dạng câu để 5 câu luyện nhanh đa dạng (không ra 5 câu cùng dạng).
    const picked = pickQuickMixed(pool, 5, param);
    return {
      mode: "quick",
      topic,
      questionIds: picked,
      titleVi: "Luyện nhanh",
    };
  }

  const round = getRound(param);
  if (round) {
    return {
      mode: "round",
      roundId: round.id,
      questionIds: round.questionIds,
      titleVi: round.titleVi,
    };
  }
  return null;
}

/** Chọn n câu ổn định (không random mỗi render) bằng seed từ param. */
export function pickQuick(ids: string[], n: number, seed: string): string[] {
  if (ids.length <= n) return [...ids];
  // Hash đơn giản từ seed để chọn điểm bắt đầu khác nhau theo chủ đề,
  // nhưng ổn định trong cùng một lần mở.
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  const start = Math.abs(h) % ids.length;
  const out: string[] = [];
  for (let i = 0; i < n; i += 1) out.push(ids[(start + i) % ids.length]);
  return out;
}

export function nextRoundIdOf(roundId: string): string | undefined {
  // Chỉ chuỗi vòng thi (kind 'exam' hoặc không ghi kind); vòng bài không có vòng kế.
  const exams = ROUNDS.filter((r) => (r.kind ?? "exam") === "exam");
  const idx = exams.findIndex((r) => r.id === roundId);
  if (idx === -1 || idx + 1 >= exams.length) return undefined;
  return exams[idx + 1].id;
}

export function newAttemptId(): string {
  return `att-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export function buildAttempt(resolved: ResolvedPlay, nowMs: number): Attempt {
  return createAttempt({
    id: newAttemptId(),
    mode: resolved.mode,
    roundId: resolved.roundId,
    topic: resolved.topic,
    questionIds: resolved.questionIds,
    nowMs,
  });
}

/**
 * Bài học có câu được dùng trong đề thi thử (D-9: giữ nguyên ngân hàng đề,
 * bài mới không tự vào đề thi thử).
 */
export const MOCK_EXAM_LESSON_IDS: readonly string[] = [
  "lesson-01",
  "lesson-02",
  "lesson-03",
  "lesson-04",
];

/**
 * Nguồn câu cho đề thi thử: câu của bài trong MOCK_EXAM_LESSON_IDS + câu odd-one-out.
 * Đề thi thử không dùng dạng sentence-builder và listen-spell.
 */
export function examPool(questions: readonly Question[] = ALL_QUESTIONS): Question[] {
  return questions.filter(
    (q) =>
      q.kind !== "sentence-builder" &&
      q.kind !== "listen-spell" &&
      ((q.lessonId !== undefined && MOCK_EXAM_LESSON_IDS.includes(q.lessonId)) ||
        q.kind === "odd-one-out")
  );
}
