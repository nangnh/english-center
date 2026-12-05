// Chuỗi ngày học (REQ-4, REQ-7). Logic thuần, bất biến, nhận nowMs.
// P-15: hôm nay hoặc hôm qua là ngày học gần nhất → hiện độ dài chuỗi; xa hơn → 0.
// P-16: ngày lịch theo giờ thiết bị; đồng hồ lùi thì chỉ thêm vào studyDays, không đổi
// chuỗi, không xóa ngày đã ghi; chuỗi không bao giờ âm.
import type { DayKey, ReviewStore } from "@/types/review";
import { addDays, dayKey, diffDays } from "./day";

export const MAX_STUDY_DAYS = 60;

/** Đánh dấu hôm nay (theo nowMs) là ngày học và cập nhật chuỗi. */
export function markStudyDay(store: ReviewStore, nowMs: number): ReviewStore {
  const today = dayKey(nowMs);
  const studyDays = Array.from(new Set([...store.studyDays, today]))
    .sort()
    .slice(-MAX_STUDY_DAYS);

  const { lastDay, length } = store.streak;
  let streak = store.streak;
  if (lastDay === null) {
    streak = { lastDay: today, length: 1 };
  } else {
    const gap = diffDays(lastDay, today);
    if (gap === 1) streak = { lastDay: today, length: Math.max(0, length) + 1 };
    else if (gap > 1) streak = { lastDay: today, length: 1 };
    else if (gap === 0 && length < 1) streak = { lastDay: today, length: 1 };
    // gap === 0 (đã tính) hoặc gap < 0 (đồng hồ lùi): giữ nguyên chuỗi.
  }

  return { ...store, studyDays, streak: { ...streak } };
}

/** Độ dài chuỗi để hiển thị tại nowMs; luôn ≥ 0. */
export function currentStreak(store: ReviewStore, nowMs: number): number {
  const { lastDay, length } = store.streak;
  if (lastDay === null) return 0;
  const gap = diffDays(lastDay, dayKey(nowMs));
  return gap === 0 || gap === 1 ? Math.max(0, length) : 0;
}

/** 7 ngày lịch kết thúc ở hôm nay (cũ → mới), kèm đã học hay chưa. */
export function last7Days(
  store: ReviewStore,
  nowMs: number,
): { day: DayKey; studied: boolean }[] {
  const today = dayKey(nowMs);
  const studied = new Set(store.studyDays);
  const days: { day: DayKey; studied: boolean }[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const day = addDays(today, -i);
    days.push({ day, studied: studied.has(day) });
  }
  return days;
}
