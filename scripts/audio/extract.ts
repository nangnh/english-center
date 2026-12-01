// Trích xuất Pronounceable_Text (văn bản tiếng Anh phát được) từ bộ dữ liệu câu
// hỏi, theo bảng quy tắc trong design.md (mục "scripts/audio/extract.ts").
// Chạy ở build-time dưới tsx -> dùng import đường dẫn tương đối với đuôi ".js"
// (cùng phong cách scripts/content/generate.ts).

import type { Lesson, Question } from "../../src/types/index.js";
import { ENCOURAGEMENTS } from "../../src/lib/encouragements.js";
import {
  autoSpeakText,
  cardListenText,
  isEnglishOnly,
  replayText,
  speechText,
} from "../../src/lib/keyword.js";
import { normalizeText } from "../../src/lib/audio-key.js";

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
 * - `sentence-builder` → trọn câu (`words.join(" ") + endPunctuation`).
 * - `listen-spell`     → `speechTextEn` (từ đích hoặc câu nguồn). KHÔNG lấy
 *   `answerEn` riêng (biến thể câu không phát từ lẻ) và KHÔNG lấy
 *   `readingFallback.promptEn` (chỉ hiển thị). Văn bản "Nghe lại"
 *   (= speechTextEn), `promptEn`, `explanationEn` đi qua vòng chung bên dưới.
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
        if (question.promptImage) texts.push(speechText(question.questionEn));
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
        if (question.promptImage) texts.push(speechText(question.questionEn));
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
      case "sentence-builder":
        // Trọn câu đúng (đọc ở "Nghe lại" sau khi nộp). Tính tại chỗ, tương
        // đương sentenceText() trong src/lib/sentence.ts.
        texts.push(question.words.join(" ") + question.endPunctuation);
        break;
      case "listen-spell":
        texts.push(question.speechTextEn);
        break;
      default: {
        const _exhaustive: never = question;
        void _exhaustive;
        break;
      }
    }

    // Câu bài mới (English-first): đề bài và giải thích tiếng Anh.
    // Đúng các văn bản mà nút Nghe / Nghe lại / tự phát đọc lúc runtime.
    for (const t of [
      cardListenText(question),
      replayText(question),
      autoSpeakText(question),
    ]) {
      // Chỉ gửi văn bản thuần tiếng Anh cho TTS (autoSpeakText có thể chứa tiếng Việt).
      if (t && isEnglishOnly(t)) texts.push(t);
    }

    if (question.promptEn) texts.push(question.promptEn);
    if (question.explanationEn) texts.push(question.explanationEn);
  }

  // Bỏ văn bản rỗng sau chuẩn hóa (vd " "): không có gì để phát. Generator vốn
  // đã bỏ các chuỗi này nên manifest không đổi.
  return texts.filter((t) => normalizeText(t).length > 0);
}

/**
 * Từ vựng của các bài học mới (thẻ từ có nút Nghe). `titleEn` KHÔNG đưa vào vì
 * không có AudioButton nào đọc tên bài (WordCard chỉ đọc `word.en`).
 */
export function extractLessonTexts(lessons: Lesson[]): string[] {
  const texts: string[] = [];
  for (const lesson of lessons) {
    for (const word of lesson.words) texts.push(word.en);
  }
  return texts;
}

/**
 * Hai lời khen tiếng Anh của bài thi thử (src/lib/mockExam.ts, mockEncouragement).
 * Lặp lại chuỗi ở đây vì script không import alias "@/"; test T-3 bắt lệch.
 * Không gồm "Time's up!" (không nơi nào đọc).
 */
export const MOCK_EXAM_ENCOURAGEMENTS: readonly string[] = [
  "Good job! Keep going!",
  "Nice try! Let's practice more.",
];

/**
 * Toàn bộ Pronounceable_Text thô: văn bản câu hỏi + mọi Encouragement_Message
 * tiếng Anh (R8.5). Generator dùng hàm này làm nguồn đầu vào duy nhất, nhờ đó
 * mọi câu động viên hiển thị lúc runtime chắc chắn nằm trong tập tạo sẵn.
 */
export function extractPronounceableTexts(
  questions: Question[],
  lessons: Lesson[] = [],
  extraTexts: readonly string[] = [],
): string[] {
  return [
    ...extractQuestionTexts(questions),
    ...extractLessonTexts(lessons),
    ...ENCOURAGEMENTS,
    ...extraTexts,
  ];
}
