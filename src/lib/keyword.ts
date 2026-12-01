// Từ khóa/từ đích tiếng Anh để tự động phát cho mỗi câu (trừ listening).
import type { Question } from "@/types";
import { sentenceText } from "./sentence";

/**
 * Trả về chuỗi tiếng Anh nên đọc khi câu hiển thị, hoặc null nếu không nên
 * tự phát (dạng listening tự quản audio riêng để không lộ đáp án).
 */
const VI_CHARS =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

/** Chuỗi chỉ gồm tiếng Anh (không có chữ cái tiếng Việt có dấu). */
export function isEnglishOnly(text: string): boolean {
  return !VI_CHARS.test(text);
}

/**
 * Giá trị thuộc tính `lang` cho văn bản trường *En (promptEn, questionEn,
 * explanationEn): "en" khi thuần tiếng Anh để trình đọc màn hình dùng giọng
 * Anh trong trang `lang="vi"`; undefined khi rỗng hoặc lẫn chữ Việt (vd câu
 * cũ "chữ A → ___") để kế thừa `lang="vi"` (TD-01).
 */
export function enLang(text: string | null | undefined): "en" | undefined {
  return text && isEnglishOnly(text) ? "en" : undefined;
}

/**
 * Văn bản cho nút "Nghe" trên thẻ đề bài (trước khi nộp). Chỉ trả về khi
 * chuỗi thuần tiếng Anh để giọng đọc tiếng Anh không đọc sai chữ Việt.
 */
export function cardListenText(question: Question): string | null {
  const text = autoSpeakText(question);
  return text && isEnglishOnly(text) ? text : null;
}

/**
 * Văn bản cho nút "Nghe lại" trong khung phản hồi (SAU khi nộp): lúc này đọc
 * từ đích không còn làm lộ đáp án.
 */
export function replayText(question: Question): string | null {
  let text: string | null;
  switch (question.kind) {
    case "listening-choice":
      text = question.speechTextEn;
      break;
    case "fill":
      text = question.acceptedAnswers[0] ?? null;
      break;
    case "spell-fill":
    case "unscramble":
      text = question.answerEn;
      break;
    case "choice":
    case "picture-choice":
      text = autoSpeakText(question);
      break;
    case "sentence-builder":
      // Sau khi nộp: đọc trọn câu đúng.
      text = sentenceText(question);
      break;
    case "listen-spell":
      // Sau khi nộp: đọc lại đúng văn bản đã nghe (từ hoặc câu nguồn).
      text = question.speechTextEn;
      break;
    default:
      text = null;
  }
  return text && isEnglishOnly(text) ? text : null;
}

/**
 * Văn bản gửi cho giọng đọc từ một câu hiển thị: chỗ trống "___" (2+ dấu gạch
 * dưới) được thay bằng "..." để Edge TTS/Web Speech ngắt một quãng ngắn thay vì
 * đọc "underscore"/"blank". Dùng "..." ASCII (không "…") cho khớp kiểm tra văn
 * bản TTS chỉ gồm ASCII; dấu phẩy ", ," dễ bị bỏ qua hoặc đọc vấp. Nếu chỗ trống
 * đứng cuối câu thì bỏ dấu chấm ngay sau ("a ___." → "a ...") để không thành
 * "....". Chuỗi không có "__" giữ NGUYÊN (khóa mp3 cũ không đổi). Chỉ dùng
 * cho văn bản phát; hiển thị vẫn dùng questionEn gốc.
 */
export function speechText(text: string): string {
  if (!text.includes("__")) return text;
  return text
    .replace(/\s*_{2,}\s*/g, " ... ")
    .replace(/\.\.\.\s*\./g, "...")
    .replace(/\s+/g, " ")
    .trim();
}

export function autoSpeakText(question: Question): string | null {
  switch (question.kind) {
    case "choice":
      // Đọc câu hỏi tiếng Anh (vd "Choose the word for ...").
      return speechText(question.questionEn);
    case "picture-choice":
      return speechText(question.questionEn);
    case "fill":
      // Câu có tranh: đọc "What is this?" (không lộ đáp án).
      // Câu không tranh: không đọc (tránh lộ đáp án).
      return question.promptImage ? speechText(question.questionEn) : null;
    case "spell-fill":
      // Không đọc toàn bộ từ (sẽ lộ chữ cái cần điền).
      return null;
    case "unscramble":
      // Không đọc (lộ thứ tự chữ) -> để trẻ tự ghép.
      return null;
    case "matching":
      return null; // nhiều từ, không đọc tự động
    case "listening-choice":
      return null; // KHÔNG tự phát (R5)
    case "odd-one-out":
      return null; // đọc từ sẽ không có nghĩa; không có từ khóa gõ
    case "sentence-builder":
      return null; // đọc câu trước khi nộp sẽ lộ đáp án
    case "listen-spell":
      return null; // chỉ phát khi trẻ bấm loa (như listening-choice)
    default: {
      const _exhaustive: never = question;
      void _exhaustive;
      return null;
    }
  }
}
