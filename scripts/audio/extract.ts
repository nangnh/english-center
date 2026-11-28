// Trích xuất Pronounceable_Text (văn bản tiếng Anh phát được) từ bộ dữ liệu câu
// hỏi, theo bảng quy tắc trong design.md (mục "scripts/audio/extract.ts").
// Chạy ở build-time dưới tsx -> dùng import đường dẫn tương đối với đuôi ".js"
// (cùng phong cách scripts/content/generate.ts).

import type { Lesson, Question } from "../../src/types/index.js";
import { ENCOURAGEMENTS } from "../../src/lib/encouragements.js";

/**
 * Văn bản thô (chưa chuẩn hóa) phát được, trích từ dataset câu hỏi, theo từng
 * dạng câu. Chỉ lấy các trường tiếng Anh thực sự dùng để phát âm cho Learner:
 *
 * - `listening-choice` → `speechTextEn` (KHÔNG lấy `options[].textEn` vì là
 *   tiếng Việt và sẽ lộ đáp án — R3.5).
 * - `choice`           → `options[].textEn` (các từ tiếng Anh). `questionEn` là
 *   câu lệnh tiếng Việt-hóa nên KHÔNG lấy.
 * - `matching`         → `pairs[].leftEn` (từ tiếng Anh). `rightVi` là tiếng
 *   Việt nên bỏ.
 * - `spell-fill`       → `answerEn` (từ đầy đủ — R1.6 phát trọn vẹn một lần).
 * - `unscramble`       → `answerEn`.
 * - `fill`             → (không có văn bản tiếng Anh độc lập để phát).
 * - `picture-choice`   → (không phát âm; dùng tranh).
 */
export function extractQuestionTexts(questions: Question[]): string[] {
  const texts: string[] = [];

  for (const question of questions) {
    switch (question.kind) {
      case "listening-choice":
        // Chỉ văn bản nguồn được đọc; KHÔNG lấy options (tiếng Việt, lộ đáp án).
        texts.push(question.speechTextEn);
        break;
      case "choice":
        // Các từ tiếng Anh của lựa chọn. questionEn chỉ lấy khi câu dùng tranh
        // làm đề (khi đó là câu tiếng Anh thật, vd "What is this?"); câu không
        // tranh có questionEn tiếng Việt-hóa nên bỏ qua.
        if (question.promptImage) texts.push(question.questionEn);
        for (const option of question.options) {
          texts.push(option.textEn);
        }
        break;
      case "matching":
        // Từ tiếng Anh ở vế trái; bỏ rightVi (tiếng Việt).
        for (const pair of question.pairs) {
          texts.push(pair.leftEn);
        }
        break;
      case "spell-fill":
        texts.push(question.answerEn);
        break;
      case "unscramble":
        texts.push(question.answerEn);
        break;
      case "fill":
        // Câu có tranh: đọc câu hỏi tiếng Anh ("What is this?"), không lộ đáp án.
        if (question.promptImage) texts.push(question.questionEn);
        break;
      case "picture-choice":
        // Không phát âm; dùng tranh.
        break;
      case "odd-one-out":
        // Các từ tiếng Anh của lựa chọn (nhóm nghĩa không phát âm).
        for (const option of question.options) {
          texts.push(option.textEn);
        }
        break;
      default: {
        const _exhaustive: never = question;
        void _exhaustive;
        break;
      }
    }

    // Câu bài mới (English-first): đề bài và giải thích tiếng Anh.
    if (question.promptEn) texts.push(question.promptEn);
    if (question.explanationEn) texts.push(question.explanationEn);
  }

  return texts;
}

/** Từ vựng và tên bài của các bài học mới (thẻ từ có nút Nghe). */
export function extractLessonTexts(lessons: Lesson[]): string[] {
  const texts: string[] = [];
  for (const lesson of lessons) {
    texts.push(lesson.titleEn);
    for (const word of lesson.words) texts.push(word.en);
  }
  return texts;
}

/**
 * Toàn bộ Pronounceable_Text thô: văn bản câu hỏi + mọi Encouragement_Message
 * tiếng Anh (R8.5). Generator dùng hàm này làm nguồn đầu vào duy nhất, nhờ đó
 * mọi câu động viên hiển thị lúc runtime chắc chắn nằm trong tập tạo sẵn.
 */
export function extractPronounceableTexts(
  questions: Question[],
  lessons: Lesson[] = [],
): string[] {
  return [
    ...extractQuestionTexts(questions),
    ...extractLessonTexts(lessons),
    ...ENCOURAGEMENTS,
  ];
}
