// Kiểu dữ liệu cho phần "Luyện âm" (run 2026-12-04-phonics-practice, S-2).
// Tách khỏi union Question: câu phonics KHÔNG vào ALL_QUESTIONS/LESSON_QUESTIONS,
// nên validateBank, luyện nhanh theo bài, đề thi thử và Góc chơi không thấy chúng.
// Không có trường tiếng Việt (English-first).

import type { Difficulty } from "./index";

/** Vị trí âm đích trong từ (bảng vị trí C-3, chờ GATE-CONTENT). */
export type PhonicsSoundPosition = "start" | "middle" | "end" | "start-end";

/** Một đoạn chữ được tô trong từ: chỉ số ký tự, `end` loại trừ (như String.slice). */
export interface PhonicsMark {
  start: number;
  end: number;
}

/** Từ mẫu ở bước Meet: từ của Unit, chữ đích tô màu đúng vị trí đã duyệt. */
export interface PhonicsMeetWord {
  en: string;
  asset: string; // SVG trong /illustrations, chép từ lessons.json
  alt: string; // mô tả tiếng Anh, chép từ lessons.json
  marks: PhonicsMark[];
  position: PhonicsSoundPosition;
}

/** Một tranh lựa chọn trong câu Find / Odd one out. */
export interface PhonicsOption {
  id: string;
  en: string;
  asset: string;
  alt: string;
  /** Từ có chứa âm đích của Unit hay không. */
  hasSound: boolean;
}

/** Bước chấm điểm: Find (tìm tranh có âm) hoặc Odd one out (tìm tranh không có âm). */
export type PhonicsItemStep = "find" | "odd";

export interface PhonicsItem {
  /** "ph-uNN-f1"… cho Find, "ph-uNN-o1"… cho Odd one out. */
  id: string;
  step: PhonicsItemStep;
  promptEn: string;
  explanationEn: string;
  options: PhonicsOption[];
  correctOptionId: string;
  difficulty: Difficulty;
}

/** Bộ luyện âm của một bài (Lesson). */
export interface PhonicsSet {
  lessonId: string;
  unit: number;
  /** Bằng Lesson.phonics (vd "k", "sh", "er"). */
  sound: string;
  titleEn: string;
  meet: PhonicsMeetWord[];
  items: PhonicsItem[];
}

/**
 * Quy tắc âm của một Unit, là ĐẦU VÀO cho lib (đến từ
 * scripts/content/phonics-source.ts sau GATE-CONTENT, C-2/C-3/C-7).
 * Lib không viết cứng nội dung này.
 */
export interface PhonicsUnitRule {
  lessonId: string;
  unit: number;
  sound: string;
  /** Các chữ viết được phép tô cho âm đích (vd ["k"], ["qu"], ["er"]). */
  graphemes: string[];
  /** Chuỗi chữ đích: nhiễu chứa một chuỗi này bị loại (vd "k", "qu"). */
  targetLetters: string[];
  /** Từ bị loại khỏi nhiễu: âm đích viết khác chữ, cặp âm gần (vd cake, quiz, box với /k/). */
  excludedWords: string[];
}

/** Bước của một lượt luyện âm. */
export type PhonicsStep = "meet" | PhonicsItemStep | "done";
