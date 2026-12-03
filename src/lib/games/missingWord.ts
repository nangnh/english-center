// Câu thiếu từ: logic thuần (REQ-13, C-5) trên câu nguồn trừu tượng.
// Chưa nối dữ liệu. Câu trùng chữ nhưng khác từ che (vd "She's riding a bike." che "bike"
// ở lesson-02, che "riding" ở lesson-11) là hai mục khác nhau: KHÔNG gộp như Xếp câu nhanh.
import type { GameWord, LessonId, MissingWordItem } from "@/types/games";
import { stableShuffle } from "@/lib/shuffle";
import { pickDistinct, wordsOf } from "./lessonPool";

/** Đầu vào trừu tượng của một câu nguồn Câu thiếu từ. */
export interface MissingWordSource {
  sourceQuestionId: string;
  lessonId: LessonId;
  text: string;
  blankWord: string; // từ vựng của bài, xuất hiện trong `text`
}

/**
 * Số phương án mỗi câu (C-5, ĐỀ XUẤT chờ GATE-CONTENT): từ che + 2 từ nhiễu khác của
 * chính bài có câu đó, cả ở chế độ Trộn.
 */
export const MISSING_WORD_OPTION_COUNT = 3;

/** Câu đã che: phần trước, phần sau và chữ gốc tại chỗ che (giữ hoa/thường của câu). */
export interface MaskedSentence {
  before: string;
  after: string;
  original: string;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Che `blankWord` trong câu theo ranh giới từ (chữ cái, số, nháy, gạch nối không được dính
 * hai bên), không phân biệt hoa/thường; che lần xuất hiện đầu. Không tìm thấy → null.
 */
export function maskSentence(text: string, blankWord: string): MaskedSentence | null {
  const word = blankWord.trim();
  if (word.length === 0) return null;
  const re = new RegExp(`(?<![\\p{L}\\p{N}'’-])${escapeRegExp(word)}(?![\\p{L}\\p{N}'’-])`, "iu");
  const m = re.exec(text);
  if (!m) return null;
  return {
    before: text.slice(0, m.index),
    after: text.slice(m.index + m[0].length),
    original: m[0],
  };
}

function sameWord(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** Từ của bài ứng với từ che (để lấy tranh asset/alt). Không có → null. */
export function blankWordOf(lessonId: string, blankWord: string): GameWord | null {
  return wordsOf(lessonId).find((w) => sameWord(w.en, blankWord)) ?? null;
}

/**
 * Câu nguồn → item. Phương án = từ che + nhiễu là từ khác của cùng bài (C-5):
 * không trùng nhau, không trùng từ che, không dễ nhầm tranh với từ che/với nhau.
 * Trộn theo seed. Từ che không có trong câu hoặc không phải từ của bài → null.
 */
export function buildMissingWordItem(
  source: MissingWordSource,
  seed: string,
): MissingWordItem | null {
  if (!maskSentence(source.text, source.blankWord)) return null;
  const target = blankWordOf(source.lessonId, source.blankWord);
  if (!target) return null;

  const others = wordsOf(source.lessonId).filter((w) => !sameWord(w.en, target.en));
  const distractors = pickDistinct(
    stableShuffle(others, `${seed}:${source.sourceQuestionId}:distractors`),
    MISSING_WORD_OPTION_COUNT - 1,
    [target],
  );
  const options = stableShuffle(
    [target.en, ...distractors.map((w) => w.en)],
    `${seed}:${source.sourceQuestionId}:options`,
  );

  return {
    kind: "missing-word",
    sourceQuestionId: source.sourceQuestionId,
    lessonId: source.lessonId,
    text: source.text,
    blankWord: target.en,
    options,
  };
}

/** Id mục: câu + từ che (câu trùng chữ khác từ che là hai mục khác nhau). */
export function missingWordItemId(item: Pick<MissingWordItem, "sourceQuestionId" | "blankWord">): string {
  return `${item.sourceQuestionId}/${item.blankWord}`;
}

/** Đúng khi phương án chọn là từ che. */
export function isCorrectChoice(item: MissingWordItem, choice: string): boolean {
  return sameWord(choice, item.blankWord);
}

/**
 * Điền phương án vào chỗ trống. Chọn đúng → đúng chuỗi câu nguồn (giữ hoa/thường gốc);
 * chọn sai → câu với từ đã chọn. Không che được → câu nguồn.
 */
export function fill(item: MissingWordItem, choice: string): string {
  const masked = maskSentence(item.text, item.blankWord);
  if (!masked) return item.text;
  const word = isCorrectChoice(item, choice) ? masked.original : choice;
  return `${masked.before}${word}${masked.after}`;
}

/** Tranh đi kèm = tranh (asset/alt) của từ bị che, lấy từ LESSONS. */
export function pictureOf(item: MissingWordItem): Pick<GameWord, "asset" | "alt"> | null {
  const w = blankWordOf(item.lessonId, item.blankWord);
  return w ? { asset: w.asset, alt: w.alt } : null;
}

/**
 * Mục kế tiếp: trộn theo seed, khác mục trước (`prevId`, theo missingWordItemId) khi có
 * > 1 mục. Không gộp câu trùng chữ. Không có mục hợp lệ → null.
 */
export function nextMissingWord(
  sources: readonly MissingWordSource[],
  seed: string,
  prevId?: string | null,
): MissingWordItem | null {
  const order = stableShuffle([...sources], `${seed}:target`);
  let fallback: MissingWordItem | null = null;
  for (const s of order) {
    const item = buildMissingWordItem(s, seed);
    if (!item) continue;
    if (missingWordItemId(item) !== prevId) return item;
    fallback ??= item;
  }
  return fallback;
}
