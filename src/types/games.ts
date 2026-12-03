// Kiểu dữ liệu cho Góc chơi (run 2026-12-02-game-corner).
// Khu cộng thêm: không đổi Question/Round/Attempt/Progress trong ./index.ts.

/** 4 trò của Góc chơi. */
export type GameId = "pairs" | "listen-find" | "quick-sentences" | "missing-word";

export const GAME_IDS: readonly GameId[] = [
  "pairs",
  "listen-find",
  "quick-sentences",
  "missing-word",
];

export function isGameId(value: unknown): value is GameId {
  return typeof value === "string" && (GAME_IDS as readonly string[]).includes(value);
}

/** Trò luyện từ (pool từ LESSONS) hay luyện câu (câu nguồn đã duyệt). */
export type GameKind = "word" | "sentence";

/** Id bài học (Lesson.id), vd "lesson-01". */
export type LessonId = `lesson-${string}`;

/** Lựa chọn bài ở bottom sheet: một bài hoặc "Trộn bài đã học". */
export type LessonSelection = "mix" | LessonId;

export function isLessonSelection(value: unknown): value is LessonSelection {
  return value === "mix" || (typeof value === "string" && /^lesson-\d{2}$/.test(value));
}

/** Một từ của bài, lấy từ LessonWord (en/asset/alt) kèm bài nguồn. */
export interface GameWord {
  lessonId: LessonId;
  en: string;
  asset: string; // SVG/ảnh trong /illustrations
  alt: string; // mô tả tiếng Anh
}

// ---- Item theo trò (discriminated union theo `kind`) ----

/** Một thẻ úp ở Lật thẻ. Hai thẻ cùng `pairKey` là một cặp (một mặt chữ, một mặt tranh). */
export interface PairCard {
  kind: "pair-card";
  cardId: string;
  pairKey: string; // = word.en
  face: "word" | "picture";
  word: GameWord;
}

/** Một câu ở Nghe và tìm: nghe `target.en`, chọn tranh trong `options` (cùng bài). */
export interface ListenFindItem {
  kind: "listen-find";
  itemId: string;
  target: GameWord;
  options: GameWord[];
}

/** Một câu ở Xếp câu nhanh. Văn bản đọc từ trường nguồn của LESSON_QUESTIONS. */
export interface QuickSentenceItem {
  kind: "quick-sentence";
  sourceQuestionId: string;
  lessonId: LessonId;
  text: string; // câu nguồn đầy đủ
  tiles: string[]; // thẻ theo đúng thứ tự nguồn (dấu câu cuối là thẻ riêng)
}

/** Một câu ở Câu thiếu từ. */
export interface MissingWordItem {
  kind: "missing-word";
  sourceQuestionId: string;
  lessonId: LessonId;
  text: string; // câu nguồn đầy đủ
  blankWord: string; // từ bị khuyết (đáp án đúng)
  options: string[]; // blankWord + từ nhiễu cùng bài
}

export type GameItem = PairCard | ListenFindItem | QuickSentenceItem | MissingWordItem;

// ---- Đồng hồ ----

/** "idle": đã tạo, chưa bắt đầu đếm ngược. */
export type ClockPhase = "idle" | "countdown" | "running" | "ended";

/** Lý do dừng đồng hồ. Còn ít nhất một lý do thì không trừ giờ. */
export type PauseReason = "user" | "hidden" | "audio";

export type CountdownStep = 3 | 2 | 1;

// ---- Lượt chơi ----

/** Trạng thái điểm của một lượt 60 giây (thuần, bất biến). */
export interface GameRunState {
  score: number; // luôn ≥ 0
  streak: number; // số câu/cặp đúng liên tiếp hiện tại
  multiplier: number; // hệ số combo đang áp dụng (1..MAX_MULTIPLIER)
  correctCount: number;
  wrongCount: number;
  fastCount: number; // số lần nhận thưởng tốc độ
  bonusSecondsTotal: number; // tổng giây thưởng đã cộng (theo P-3 luôn 0)
}

/** Kỷ lục của một trò × lựa chọn bài (S-2). */
export interface GameRecord {
  game: GameId;
  selection: LessonSelection;
  score: number;
  correct: number;
  stars: 1 | 2 | 3;
  achievedAtMs: number;
}

/** Kết quả một lượt đã xong, dùng để so với kỷ lục. */
export interface GameResult {
  score: number;
  correct: number;
}
