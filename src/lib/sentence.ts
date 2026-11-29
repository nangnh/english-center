// Logic thuần cho dạng sentence-builder (sắp xếp thẻ từ thành câu).
import type { SentenceBuilderQuestion } from "@/types";
import { stableShuffle } from "./shuffle";

export interface WordCard {
  id: string;
  text: string;
}

/** Câu đúng hoàn chỉnh: các từ nối bằng dấu cách, kèm dấu câu cuối. */
export function sentenceText(q: SentenceBuilderQuestion): string {
  return q.words.join(" ") + q.endPunctuation;
}

/**
 * Tạo thẻ từ, xáo trộn ổn định theo id câu (không ngẫu nhiên lúc render).
 * Id thẻ theo vị trí nên duy nhất kể cả khi từ lặp lại.
 * Nếu thứ tự hiển thị trùng đáp án thì xoay một bước để không lộ đáp án.
 */
export function buildWordCards(q: SentenceBuilderQuestion): WordCard[] {
  const cards: WordCard[] = q.words.map((text, i) => ({ id: `w${i}`, text }));
  const shuffled = stableShuffle(cards, `${q.id}:sentence`);
  const sameAsAnswer = shuffled.every((c, i) => c.text === q.words[i]);
  if (sameAsAnswer && shuffled.length > 1) {
    return [shuffled[shuffled.length - 1], ...shuffled.slice(0, -1)];
  }
  return shuffled;
}

/** Danh sách từ theo thứ tự id thẻ đã chọn; bỏ qua id không tồn tại. */
export function assembleSentence(cards: WordCard[], order: string[]): string[] {
  const byId = new Map(cards.map((c) => [c.id, c.text]));
  return order.flatMap((id) => {
    const text = byId.get(id);
    return text === undefined ? [] : [text];
  });
}

/**
 * Đúng khi chuỗi từ ghép được khớp q.words: đủ độ dài, đúng thứ tự,
 * phân biệt hoa thường. So theo chữ, không theo id, nên từ lặp vẫn chỉ có một đáp án.
 */
export function isSentenceCorrect(
  q: SentenceBuilderQuestion,
  order: string[],
  cards: WordCard[] = buildWordCards(q)
): boolean {
  // Mỗi thẻ chỉ dùng một lần.
  if (new Set(order).size !== order.length) return false;
  const words = assembleSentence(cards, order);
  return (
    words.length === q.words.length &&
    words.every((w, i) => w === q.words[i])
  );
}

/** Lời cảnh báo nhẹ khi bé xếp đúng một cách "đúng ngữ pháp nhưng vô nghĩa" đã liệt kê. */
export const SENTENCE_NONSENSE_WARNING = "Good try! That sounds funny. Try again.";

/**
 * Đúng khi chuỗi từ ghép được khớp chính xác một mục trong q.nonsenseOrders
 * (đủ độ dài, đúng thứ tự, phân biệt hoa thường). Cách so giống isSentenceCorrect.
 * Không có danh sách hoặc thứ tự khác -> false (theo luồng sai/thử lại thường).
 */
export function isNonsenseOrder(
  q: SentenceBuilderQuestion,
  order: string[],
  cards: WordCard[] = buildWordCards(q)
): boolean {
  const lists = q.nonsenseOrders;
  if (!lists || lists.length === 0) return false;
  if (new Set(order).size !== order.length) return false;
  const words = assembleSentence(cards, order);
  if (words.length !== q.words.length) return false;
  return lists.some(
    (entry) =>
      entry.length === words.length && entry.every((w, i) => w === words[i])
  );
}
