// Kiểu dữ liệu cho Sổ ôn tập và chuỗi ngày học (run 2026-12-05-daily-review).
// Khu cộng thêm: không đổi Question/Round/Attempt/Progress trong ./index.ts.
// Lưu ở khóa riêng 'english-garden:review:v1' (S-1), xem src/lib/review/storage.ts.

/** Ngày lịch theo giờ thiết bị, dạng 'YYYY-MM-DD' (xem src/lib/review/day.ts). */
export type DayKey = string;

/** Một câu trong sổ ôn tập, khóa theo Question.id. */
export interface ReviewEntry {
  /** Số lần sai, 1..MAX_WRONG (99). */
  wrongCount: number;
  firstWrongAtMs: number;
  lastWrongAtMs: number;
  /** Ngày lịch của lần sai gần nhất. */
  lastWrongDay: DayKey;
  /** Các ngày lịch ôn đúng ngay lần 1 (khác lastWrongDay), đã khử trùng, tăng dần. */
  correctDays: DayKey[];
  /** Lần ôn gần nhất (đúng hay sai) trong lượt ôn. */
  lastReviewedAtMs?: number;
  /** Câu nối cặp: id các cặp nối sai lần gần nhất. */
  focusPairIds?: string[];
}

export interface StreakState {
  lastDay: DayKey | null;
  length: number;
}

export interface ReviewStore {
  schemaVersion: 1;
  entries: Record<string, ReviewEntry>;
  /** Ngày đã học, tăng dần, tối đa 60 ngày gần nhất. */
  studyDays: DayKey[];
  streak: StreakState;
  lastReviewDoneDay: DayKey | null;
}

/** Kết quả một câu trong lượt ôn: đúng ngay lần 1 hoặc sai lần 1. */
export type ReviewOutcome = "first-correct" | "wrong";

/** Hoạt động được tính là một ngày học (P-14). */
export type StudyActivity = "review" | "lesson-round" | "quick-lesson" | "phonics";

/** Trạng thái thẻ "Ôn tập hôm nay" ở trang chủ. */
export type ReviewCardState =
  | { kind: "due"; count: number }
  | { kind: "done-today"; moreCount: number }
  | { kind: "empty"; nextLesson: { unit: number; roundId: string } };
