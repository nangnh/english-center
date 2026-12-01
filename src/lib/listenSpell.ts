// Logic thuần cho dạng listen-spell ("Nghe rồi ghép chữ"). Không phụ thuộc React.
import type { ListenSpellQuestion } from "@/types";
import { buildScrambledTiles, type LetterTile } from "./letters";

/** Đáp án hợp lệ: chỉ chữ thường a–z, ít nhất 2 chữ (không gạch nối, không khoảng trắng). */
export const LISTEN_SPELL_ANSWER_RE = /^[a-z]{2,}$/;

export interface SentenceTokens {
  /** Các viên theo khoảng trắng, đã tách dấu câu cuối (. ? !) khỏi viên cuối. */
  words: string[];
  /** Dấu câu cuối câu (vd "." hoặc "?"), rỗng nếu không có. */
  endPunctuation: string;
}

/**
 * Tách câu nguồn thành các viên theo khoảng trắng; dấu câu cuối (chuỗi . ? !
 * ở cuối câu) tách riêng để hiển thị ngoài viên.
 * Vd "This is a bike." -> { words: ["This","is","a","bike"], endPunctuation: "." }.
 */
export function splitSentence(sentence: string): SentenceTokens {
  const trimmed = sentence.trim();
  const m = /[.?!]+$/.exec(trimmed);
  const endPunctuation = m ? m[0] : "";
  const body = m ? trimmed.slice(0, m.index) : trimmed;
  const words = body.split(/\s+/).filter((w) => w.length > 0);
  return { words, endPunctuation };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Regex tìm từ nguyên vẹn: không phân biệt hoa/thường, không có chữ cái hoặc
 * dấu gạch nối liền trước/sau (vd "ox" không khớp "box", "fox").
 */
export function wholeWordRegExp(word: string): RegExp {
  return new RegExp(`(?<![A-Za-z-])${escapeRegExp(word)}(?![A-Za-z-])`, "gi");
}

/** Số lần từ xuất hiện nguyên vẹn trong văn bản. */
export function countWholeWord(text: string, word: string): number {
  if (word.length === 0) return 0;
  return (text.match(wholeWordRegExp(word)) ?? []).length;
}

/** Bỏ dấu câu bám đầu/cuối viên (vd "bike," -> "bike"), giữ ký tự bên trong ("She's"). */
function tokenCore(token: string): string {
  return token.replace(/^[^A-Za-z]+/, "").replace(/[^A-Za-z]+$/, "");
}

/**
 * Chỉ số viên chứa từ đích (so sánh không phân biệt hoa/thường, viên bỏ dấu
 * câu bám hai đầu phải bằng đúng từ đích). Trả về -1 nếu không có hoặc có
 * nhiều hơn một viên khớp (vị trí mơ hồ).
 */
export function findTargetIndex(words: readonly string[], answerEn: string): number {
  const target = answerEn.toLowerCase();
  let found = -1;
  for (let i = 0; i < words.length; i += 1) {
    if (tokenCore(words[i]).toLowerCase() === target) {
      if (found !== -1) return -1;
      found = i;
    }
  }
  return found;
}

/** Ô chữ của câu: xáo ổn định theo id câu (dùng chung với unscramble). */
export function buildListenSpellTiles(
  q: Pick<ListenSpellQuestion, "answerEn" | "id">
): LetterTile[] {
  return buildScrambledTiles(q.answerEn, q.id);
}

/** Ghép chuỗi từ các ô trả lời; ô trống hoặc id lạ thành chuỗi rỗng. */
export function assembleSlots(
  tiles: readonly LetterTile[],
  slots: ReadonlyArray<string | null>
): string {
  const byId = new Map(tiles.map((t) => [t.id, t.letter]));
  return slots.map((id) => (id === null ? "" : byId.get(id) ?? "")).join("");
}

/** Mẫu câu nguồn bị cấm (REQ-3): câu siêu ngôn ngữ, câu lệnh/câu hỏi của dạng khác, chỗ trống. */
export const FORBIDDEN_SOURCE_PATTERNS: readonly RegExp[] = [
  /^\s*The word is\b/i,
  /^\s*You heard\b/i,
  /\bstarts with\b/i,
  /\bends with\b/i,
  /\bhas the letter\b/i,
  /__/,
  /^\s*Find /i,
  /^\s*Which one is\b/i,
];

/**
 * Trả về mô tả mẫu bị cấm đầu tiên mà văn bản phát khớp, hoặc null.
 * Ngoài các mẫu trong FORBIDDEN_SOURCE_PATTERNS còn chặn dấu ngoặc kép bao
 * quanh một đoạn (vd "pasta" trong ngoặc), vì làm lộ cách viết.
 */
export function forbiddenSourceMatch(text: string): string | null {
  for (const re of FORBIDDEN_SOURCE_PATTERNS) {
    if (re.test(text)) return re.source;
  }
  if (/["“][^"“”]*["”]/.test(text)) return "ngoặc kép";
  return null;
}
