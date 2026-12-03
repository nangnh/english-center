// Mọi chuỗi mới của Góc chơi ở một file để content-review và test quét.
//
// CHUỖI TIẾNG ANH: giá trị cuối theo C-9, đã duyệt ở GATE-CONTENT (02/12/2026).
// Không đọc to các chuỗi này (C-10); chỉ hiển thị.
//
// Nút điều khiển/điều hướng: tiếng Việt theo P-6 (đã duyệt ở GATE-PLAN), như PlayClient.
import type { GameId } from "@/types/games";

// ---- Tiếng Anh trong trò (C-9, đã duyệt) ----

/** Tên trò (C-9). */
export const GAME_NAMES_EN: Readonly<Record<GameId, string>> = {
  pairs: "Find the Pairs",
  "listen-find": "Listen and Find",
  "quick-sentences": "Quick Sentences",
  "missing-word": "Missing Word",
};

/** Đề một dòng trong thẻ chơi (C-9). Ba đề sau đã có mp3; "Find the pairs." là mới. */
export const GAME_PROMPTS_EN: Readonly<Record<GameId, string>> = {
  pairs: "Find the pairs.",
  "listen-find": "Listen and choose.",
  "quick-sentences": "Put the words in order.",
  "missing-word": "Look and choose.",
};

/** Lời trong trò (C-9). */
export const GAME_LINES_EN = {
  ready: "Ready?",
  go: "Go!",
  timesUp: "Time's up!",
  newRecord: "New record!",
} as const;

/** "x2" / "x3" (C-9: không có chữ "Combo"; ComboBadge hiện kèm biểu tượng lửa). */
export function comboLabelEn(multiplier: number): string {
  return `x${multiplier}`;
}

/** Danh sách phẳng mọi chuỗi tiếng Anh mới, cho content-review/test quét. */
export const ALL_GAME_STRINGS_EN: readonly string[] = [
  ...Object.values(GAME_NAMES_EN),
  ...Object.values(GAME_PROMPTS_EN),
  ...Object.values(GAME_LINES_EN),
  comboLabelEn(2),
  comboLabelEn(3),
];

// ---- Tiếng Việt cho điều hướng/nút điều khiển (P-6) ----

export const GAME_CONTROLS_VI = {
  pause: "Tạm dừng",
  resume: "Tiếp tục",
  playAgain: "Chơi lại",
  backToHub: "Về Góc chơi",
  start: "Bắt đầu",
  randomPlay: "Chơi ngẫu nhiên",
  hubTitle: "Góc chơi",
  hubQuestion: "Hôm nay chơi gì?",
  mixLessons: "Trộn bài đã học",
  record: "Kỷ lục của bé",
  soundOn: "Bật âm thanh",
  soundOff: "Tắt âm thanh",
  invalidParams: "Không tìm thấy trò chơi này.",
} as const;

/** Loại trò hiển thị trong sheet: "Luyện từ • 60 giây" / "Luyện câu • 60 giây". */
export const GAME_KIND_LABELS_VI = {
  word: "Luyện từ",
  sentence: "Luyện câu",
} as const;

/** Nhãn truy cập cho đồng hồ (role="timer"). */
export function timerAriaLabelVi(remainingSeconds: number): string {
  return `Còn lại ${Math.max(0, Math.ceil(remainingSeconds))} giây`;
}
