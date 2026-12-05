// Sổ ôn tập: ghi câu sai và kết quả ôn (REQ-1, REQ-3). Logic thuần, bất biến:
// mỗi hàm trả ReviewStore mới, không đọc bộ nhớ trình duyệt, không đọc đồng hồ (nhận nowMs).
// Quy tắc: P-6 (ra sổ sau 2 ngày lịch đúng ngay lần 1, không tính ngày sai gần nhất),
// P-9 (sai lại thì tiến độ về 0), S-3 (tối đa 100 câu, số lần sai dừng ở 99).
import type { ReviewEntry, ReviewOutcome, ReviewStore } from "@/types/review";
import { dayKey } from "./day";

export const GRADUATE_DAYS = 2;
export const MAX_ENTRIES = 100;
export const MAX_WRONG = 99;

/** Bỏ các mục có lần sai gần nhất cũ nhất cho tới khi còn MAX_ENTRIES; không bỏ `keepId`. */
function enforceLimit(
  entries: Record<string, ReviewEntry>,
  keepId: string,
): Record<string, ReviewEntry> {
  const ids = Object.keys(entries);
  if (ids.length <= MAX_ENTRIES) return entries;
  const candidates = ids
    .filter((id) => id !== keepId)
    .sort((a, b) => {
      const byTime = entries[a].lastWrongAtMs - entries[b].lastWrongAtMs;
      if (byTime !== 0) return byTime;
      return a < b ? -1 : a > b ? 1 : 0;
    });
  const next = { ...entries };
  const removeCount = ids.length - MAX_ENTRIES;
  for (const id of candidates.slice(0, removeCount)) delete next[id];
  return next;
}

/**
 * Ghi một lần sai cho câu `qid` tại `nowMs`: thêm mục mới hoặc tăng wrongCount (trần 99),
 * cập nhật lần sai gần nhất, xóa các ngày đúng (P-9), giữ tối đa 100 mục.
 * `focusPairIds` (câu nối cặp): có ít nhất một id thì thay danh sách cũ, không có thì giữ cũ.
 */
export function recordWrong(
  store: ReviewStore,
  qid: string,
  nowMs: number,
  focusPairIds?: readonly string[],
): ReviewStore {
  const prev = Object.prototype.hasOwnProperty.call(store.entries, qid)
    ? store.entries[qid]
    : undefined;
  const focus =
    focusPairIds && focusPairIds.length > 0
      ? Array.from(new Set(focusPairIds))
      : prev?.focusPairIds;

  const entry: ReviewEntry = {
    wrongCount: Math.min(MAX_WRONG, (prev?.wrongCount ?? 0) + 1),
    firstWrongAtMs: prev?.firstWrongAtMs ?? nowMs,
    lastWrongAtMs: nowMs,
    lastWrongDay: dayKey(nowMs),
    correctDays: [],
  };
  if (prev?.lastReviewedAtMs !== undefined) entry.lastReviewedAtMs = prev.lastReviewedAtMs;
  if (focus !== undefined) entry.focusPairIds = [...focus];

  const entries = enforceLimit({ ...store.entries, [qid]: entry }, qid);
  return { ...store, entries };
}

/**
 * Ghi kết quả một câu trong lượt ôn.
 * - 'wrong': như recordWrong, thêm lastReviewedAtMs = nowMs.
 * - 'first-correct': thêm ngày hôm nay vào correctDays nếu khác lastWrongDay và chưa có (P-6);
 *   đủ GRADUATE_DAYS ngày thì xóa mục khỏi sổ (graduated = true).
 * Câu không có trong sổ mà đúng ngay: không đổi gì.
 */
export function recordReviewOutcome(
  store: ReviewStore,
  qid: string,
  outcome: ReviewOutcome,
  nowMs: number,
): { store: ReviewStore; graduated: boolean } {
  if (outcome === "wrong") {
    const next = recordWrong(store, qid, nowMs);
    const entry = next.entries[qid];
    return {
      store: { ...next, entries: { ...next.entries, [qid]: { ...entry, lastReviewedAtMs: nowMs } } },
      graduated: false,
    };
  }

  if (!Object.prototype.hasOwnProperty.call(store.entries, qid)) {
    return { store, graduated: false };
  }
  const prev = store.entries[qid];
  const today = dayKey(nowMs);
  const correctDays =
    today !== prev.lastWrongDay && !prev.correctDays.includes(today)
      ? [...prev.correctDays, today].sort()
      : [...prev.correctDays];

  if (correctDays.length >= GRADUATE_DAYS) {
    const entries = { ...store.entries };
    delete entries[qid];
    return { store: { ...store, entries }, graduated: true };
  }

  const entry: ReviewEntry = { ...prev, correctDays, lastReviewedAtMs: nowMs };
  return { store: { ...store, entries: { ...store.entries, [qid]: entry } }, graduated: false };
}
