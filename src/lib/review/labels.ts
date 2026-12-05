// Chuỗi hiển thị của Sổ ôn tập, nguyên văn theo GATE-CONTENT C-1..C-13
// (artifacts/review-content-decisions.md). Không thêm chữ ngoài bảng đã duyệt.
import type { DayKey } from "@/types/review";

// C-1
export const REVIEW_CARD_TITLE = "Ôn tập hôm nay";

// C-2
export const dueCountText = (n: number): string => `${n} câu cần ôn`;

// C-3
export const REVIEW_NOW = "Ôn ngay";
export const REVIEW_MORE = "Ôn thêm";
export const reviewNowAria = (n: number): string => `Ôn ngay ${n} câu`;
export const reviewMoreAria = (n: number): string => `Ôn thêm ${n} câu`;

// C-4
export const REVIEW_DONE_TODAY = "Hôm nay bé đã ôn xong. Giỏi lắm!";

// C-5 (link "Học Bài {N}" tới /play/?round=lesson-NN)
export const REVIEW_EMPTY = "Chưa có câu cần ôn.";
export const studyLessonLink = (unit: number): string => `Học Bài ${unit}`;
export const lessonRoundHref = (unit: number): string =>
  `/play/?round=lesson-${String(unit).padStart(2, "0")}`;

// C-6 (🔥 để aria-hidden ở nơi hiển thị; chuỗi 0 thì ẩn chip)
export const STREAK_EMOJI = "🔥";
export const streakText = (n: number): string =>
  n === 1 ? "1 ngày học" : `${n} ngày liên tiếp`;
export const STREAK_CONTINUE = "Hôm nay mình học tiếp nhé!";

// C-7
export const REVIEW_PLAY_TITLE = "Ôn tập";
export const reviewProgressPill = (x: number, n: number): string => `Câu ${x}/${n}`;

// C-8
export const REVIEW_FINISHED = "Bé ôn xong rồi!";
export const firstTryText = (c: number, n: number): string => `Đúng ngay lần đầu: ${c}/${n} câu`;
export const graduatedText = (g: number): string => `${g} câu bé đã nhớ, không cần ôn nữa`;
export const GO_HOME = "Về trang chủ";
export const REVIEW_NONE_LEFT = "Hôm nay không còn câu cần ôn.";

// C-9
export const BOOK_HEADING = "Sổ ôn tập";
export const waitingText = (n: number): string => `${n} câu đang chờ ôn`;
export const wordWrongText = (word: string, k: number): string => `${word} · ${k} lần sai`;
export const letterText = (letter: string): string => `chữ ${letter}`;
export const SENTENCE_GROUP = "Câu";
export const BOOK_EMPTY = "Chưa có từ nào cần ôn.";
export const CALENDAR_HEADING = "Chuỗi ngày học";
export const calendarStreakText = (n: number): string => `${n} ngày liên tiếp`;
export const WEEKDAY_COLUMNS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;

const WEEKDAY_NAMES = [
  "Chủ nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
] as const; // chỉ số = Date.getUTCDay()

function parts(day: DayKey): { y: number; m: number; d: number } {
  const [y, m, d] = day.split("-").map(Number);
  return { y, m, d };
}

/** Thứ thật của ngày lịch: 0 = Thứ Hai … 6 = Chủ nhật (khớp WEEKDAY_COLUMNS). */
export function weekdayIndex(day: DayKey): number {
  const { y, m, d } = parts(day);
  const sun0 = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return (sun0 + 6) % 7;
}

/** Tên thứ đầy đủ ("Thứ Hai"…"Chủ nhật") theo lịch thật. */
export function weekdayName(day: DayKey): string {
  const { y, m, d } = parts(day);
  return WEEKDAY_NAMES[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** Nhãn truy cập ô lịch: "{Thứ} {d}/{m}: đã học" hoặc "…: chưa học". */
export function calendarCellLabel(day: DayKey, studied: boolean): string {
  const { m, d } = parts(day);
  return `${weekdayName(day)} ${d}/${m}: ${studied ? "đã học" : "chưa học"}`;
}

// C-10
export const CLEAR_DATA_DESCRIPTION =
  "Thao tác này xóa toàn bộ điểm, huy hiệu, tiến bộ, kết quả đề thi thử, kỷ lục Góc chơi, kết quả Luyện âm, sổ ôn tập và chuỗi ngày trên thiết bị này.";

// C-13
export const STORAGE_UNAVAILABLE =
  "Trình duyệt không cho lưu dữ liệu. Sổ ôn tập chỉ giữ tạm trong phiên này.";

// C-12: cụm cấm trong chữ mới; test so khớp theo từ/cụm, chỉ trên chuỗi hiển thị mới.
export const FORBIDDEN_PHRASES: readonly string[] = [
  "mất chuỗi",
  "đứt chuỗi",
  "thất bại",
  "hay sai",
  "sai nhiều",
  "làm sai rồi",
  "kém",
  "phạt",
  "bị trừ",
  "tiếc quá",
  "sắp mất",
  "đếm ngược",
];
/** "chỉ còn … ngày/giờ/phút/giây" (C-12). */
export const FORBIDDEN_PATTERNS: readonly RegExp[] = [
  /chỉ còn(?![\p{L}\p{N}]).*(?<![\p{L}\p{N}])(ngày|giờ|phút|giây)(?![\p{L}\p{N}])/iu,
];
