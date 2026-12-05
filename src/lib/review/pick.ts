// Chọn câu cho lượt ôn (P-10). Logic thuần, nhận nowMs và hàm kiểm tra ngân hàng câu
// (không import src/data để test được).
// Bỏ câu không còn trong ngân hàng và câu đã ôn đúng hôm nay; ưu tiên câu lâu chưa ôn nhất
// (chưa ôn lần nào thì tính lúc sai gần nhất), hòa thì sai nhiều hơn trước, rồi theo id.
import type { ReviewEntry } from "@/types/review";
import { dayKey } from "./day";

export const REVIEW_BATCH_SIZE = 5;

/**
 * Câu đã được ôn đúng ngay lần 1 trong ngày của nowMs.
 * Lượt ôn sai đặt lastWrongAtMs = lastReviewedAtMs, nên lần ôn gần nhất hôm nay muộn hơn
 * lần sai gần nhất nghĩa là lần ôn đó đúng (kể cả hôm nay cũng là ngày sai, P-6).
 */
export function reviewedCorrectToday(entry: ReviewEntry, nowMs: number): boolean {
  const today = dayKey(nowMs);
  if (entry.correctDays.includes(today)) return true;
  const reviewed = entry.lastReviewedAtMs;
  return reviewed !== undefined && reviewed > entry.lastWrongAtMs && dayKey(reviewed) === today;
}

/** Id các câu còn ôn được hôm nay, đã sắp theo thứ tự ưu tiên. */
function eligibleIds(
  entries: Readonly<Record<string, ReviewEntry>>,
  hasQuestion: (id: string) => boolean,
  nowMs: number,
): string[] {
  return Object.keys(entries)
    .filter((id) => hasQuestion(id) && !reviewedCorrectToday(entries[id], nowMs))
    .sort((a, b) => {
      const ea = entries[a];
      const eb = entries[b];
      const byTime = (ea.lastReviewedAtMs ?? ea.lastWrongAtMs) - (eb.lastReviewedAtMs ?? eb.lastWrongAtMs);
      if (byTime !== 0) return byTime;
      const byWrong = eb.wrongCount - ea.wrongCount;
      if (byWrong !== 0) return byWrong;
      return a < b ? -1 : a > b ? 1 : 0;
    });
}

/** Tối đa `n` id cho lượt ôn, không lặp. */
export function pickReviewIds(
  entries: Readonly<Record<string, ReviewEntry>>,
  hasQuestion: (id: string) => boolean,
  nowMs: number,
  n: number = REVIEW_BATCH_SIZE,
): string[] {
  const limit = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  return eligibleIds(entries, hasQuestion, nowMs).slice(0, limit);
}

/** Tổng số câu còn ôn được hôm nay (không giới hạn 5; thẻ trang chủ tự lấy min). */
export function dueCount(
  entries: Readonly<Record<string, ReviewEntry>>,
  hasQuestion: (id: string) => boolean,
  nowMs: number,
): number {
  return eligibleIds(entries, hasQuestion, nowMs).length;
}
