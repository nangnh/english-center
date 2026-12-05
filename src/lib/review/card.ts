// Trạng thái thẻ "Ôn tập hôm nay" ở trang chủ (run 2026-12-05-daily-review, T-5; P-11, P-19, P-20).
// Logic thuần: nhận sổ, tiến bộ, danh sách bài, thời điểm và hàm kiểm tra ngân hàng câu qua
// tham số (không import ngân hàng câu, không đọc đồng hồ, không đọc/ghi bộ nhớ trình duyệt).
import type { Progress } from "@/types";
import type { ReviewCardState, ReviewStore } from "@/types/review";
import { PASS_SCORE } from "@/lib/engine";
import { dayKey } from "./day";
import { REVIEW_BATCH_SIZE, dueCount } from "./pick";

/** Một bài học và id vòng bài của nó (nơi gọi lấy roundId bằng lessonRoundId ở badges.ts). */
export interface CardLesson {
  unit: number;
  roundId: string;
}

/** Bài khi không có danh sách bài nào (dự phòng, không xảy ra với dữ liệu thật). */
const FALLBACK_LESSON: CardLesson = { unit: 1, roundId: "lesson-01" };

/** Cùng quy tắc isDone của LessonsClient: điểm tốt nhất của vòng bài đạt PASS_SCORE. */
function isLessonDone(progress: Pick<Progress, "bestByRound">, lesson: CardLesson): boolean {
  const best = progress.bestByRound[lesson.roundId];
  return !!best && best.score >= PASS_SCORE;
}

/**
 * Bài gợi ý khi sổ trống (P-19 (A), link /play/?round={roundId}): bài đầu tiên theo Unit
 * chưa đạt; đạt hết thì Bài 1. Trẻ mới (chưa có tiến bộ) cũng nhận Bài 1 (P-20).
 */
export function nextLessonFor(
  progress: Pick<Progress, "bestByRound">,
  lessons: readonly CardLesson[],
): CardLesson {
  const sorted = [...lessons].sort((a, b) => a.unit - b.unit);
  const next = sorted.find((l) => !isLessonDone(progress, l)) ?? sorted[0] ?? FALLBACK_LESSON;
  return { unit: next.unit, roundId: next.roundId };
}

/**
 * - 'done-today': hôm nay đã xong một lượt ôn (lastReviewDoneDay = hôm nay);
 *   moreCount = số câu còn ôn được hôm nay (> 0 thì thẻ có nút 'Ôn thêm', P-11).
 * - 'due': còn câu ôn được hôm nay; count = số câu của lượt (≤ 5).
 * - 'empty': không còn câu ôn được hôm nay (kể cả trẻ mới, P-20), kèm bài gợi ý (P-19).
 * Câu không còn trong ngân hàng (`hasQuestion` = false) và câu đã ôn đúng hôm nay không tính.
 */
export function reviewCardState(
  store: ReviewStore,
  progress: Pick<Progress, "bestByRound">,
  lessons: readonly CardLesson[],
  nowMs: number,
  hasQuestion: (id: string) => boolean,
): ReviewCardState {
  const due = dueCount(store.entries, hasQuestion, nowMs);
  if (store.lastReviewDoneDay !== null && store.lastReviewDoneDay === dayKey(nowMs)) {
    return { kind: "done-today", moreCount: due };
  }
  if (due > 0) return { kind: "due", count: Math.min(REVIEW_BATCH_SIZE, due) };
  return { kind: "empty", nextLesson: nextLessonFor(progress, lessons) };
}
