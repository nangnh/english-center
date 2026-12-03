// Xếp câu nhanh: logic thuần (REQ-12, C-3, C-4) trên câu nguồn trừu tượng.
// Chưa nối dữ liệu: câu nguồn do sentenceSources (sau GATE-CONTENT) cung cấp.
// Thứ tự đúng duy nhất là thứ tự của câu nguồn; không viết câu mới.
import type { LessonId, QuickSentenceItem } from "@/types/games";
import { stableShuffle } from "@/lib/shuffle";

/** Đầu vào trừu tượng của một câu nguồn (văn bản đọc nguyên văn từ trường nguồn). */
export interface SentenceSource {
  sourceQuestionId: string;
  lessonId: LessonId;
  text: string;
  blankWord?: string;
}

/** Một thẻ trong ngân hàng thẻ. `tileId` phân biệt hai thẻ cùng chữ (vd hai thẻ "a"). */
export interface SentenceTile {
  tileId: string;
  text: string;
}

const END_PUNCTUATION = /[.?!]+$/;

function isPunctuationTile(tile: string): boolean {
  return /^[.?!]+$/.test(tile);
}

/**
 * Tách câu thành thẻ: theo khoảng trắng, dấu câu cuối (. ? !) là thẻ riêng,
 * giữ nguyên hoa/thường và dấu nháy/gạch nối trong từ ("He's", "yo-yos").
 */
export function tokenize(text: string): string[] {
  const words = text.trim().split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return [];
  const last = words[words.length - 1];
  const match = END_PUNCTUATION.exec(last);
  if (!match || match[0] === last) return words;
  return [...words.slice(0, -1), last.slice(0, match.index), match[0]];
}

/** Ghép thẻ lại thành câu: cách nhau một khoảng trắng, dấu câu cuối dính vào từ trước. */
export function assemble(tiles: readonly string[]): string {
  let out = "";
  tiles.forEach((tile, i) => {
    if (i === 0) out = tile;
    else if (isPunctuationTile(tile) && i === tiles.length - 1) out += tile;
    else out += ` ${tile}`;
  });
  return out;
}

/** Câu nguồn → item Xếp câu nhanh (thẻ theo đúng thứ tự nguồn). */
export function toQuickSentenceItem(source: SentenceSource): QuickSentenceItem {
  return {
    kind: "quick-sentence",
    sourceQuestionId: source.sourceQuestionId,
    lessonId: source.lessonId,
    text: source.text,
    tiles: tokenize(source.text),
  };
}

function sameSequence(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((t, i) => t === b[i]);
}

/**
 * Thẻ đã trộn cho ngân hàng thẻ (ổn định theo seed). Khi có thể (≥ 2 thẻ khác chữ),
 * thứ tự chữ luôn khác thứ tự nguồn.
 */
export function buildTiles(item: QuickSentenceItem, seed: string): SentenceTile[] {
  const tiles: SentenceTile[] = item.tiles.map((text, i) => ({
    tileId: `${item.sourceQuestionId}#${i}`,
    text,
  }));
  const canDiffer = new Set(item.tiles).size > 1;
  if (!canDiffer) return tiles;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const shuffled = stableShuffle(tiles, `${seed}:tiles:${attempt}`);
    if (!sameSequence(shuffled.map((t) => t.text), item.tiles)) return shuffled;
  }
  // Dự phòng: xoay một vị trí (khác thứ tự nguồn khi các thẻ không cùng chữ).
  return [...tiles.slice(1), tiles[0]];
}

/** Đúng khi chuỗi thẻ trẻ xếp trùng từng thẻ với thứ tự nguồn (C-4: chỉ một thứ tự đúng). */
export function isCorrectOrder(
  item: QuickSentenceItem,
  arranged: readonly (string | SentenceTile)[],
): boolean {
  const texts = arranged.map((t) => (typeof t === "string" ? t : t.text));
  return sameSequence(texts, item.tiles);
}

/**
 * Gộp câu trùng chữ (C-3): cùng `text` thì giữ một câu, ưu tiên bài nhỏ hơn
 * (lesson-02 trước lesson-11), cùng bài thì giữ câu xuất hiện trước. Giữ thứ tự xuất hiện.
 * Chỉ dùng cho Xếp câu nhanh; Câu thiếu từ không gộp.
 */
export function dedupeSentences<T extends SentenceSource>(sources: readonly T[]): T[] {
  const byText = new Map<string, T>();
  const order: string[] = [];
  for (const s of sources) {
    const kept = byText.get(s.text);
    if (!kept) {
      byText.set(s.text, s);
      order.push(s.text);
    } else if (s.lessonId < kept.lessonId) {
      byText.set(s.text, s);
    }
  }
  return order.map((text) => byText.get(text) as T);
}

/** Trạng thái xoay vòng câu của một lượt (thuần, bất biến). */
export interface SentenceDeckState {
  order: string[]; // sourceQuestionId theo thứ tự của vòng hiện tại
  index: number; // vị trí câu kế tiếp trong `order`
  cycle: number; // số lần đã trộn lại
  lastId: string | null; // câu vừa ra
}

function cycleOrder(ids: readonly string[], seed: string, cycle: number, lastId: string | null): string[] {
  const order = stableShuffle([...ids], `${seed}:cycle:${cycle}`);
  // Không lặp liền kề khi sang vòng mới.
  if (order.length > 1 && order[0] === lastId) {
    [order[0], order[1]] = [order[1], order[0]];
  }
  return order;
}

/**
 * Câu kế tiếp: gộp câu trùng chữ, trộn theo seed; hết vòng thì trộn lại và lặp,
 * không để cùng một câu ra hai lần liền nhau (khi có > 1 câu). Lượt chỉ dừng khi hết giờ.
 * `state` null = đầu lượt. Không có câu → null.
 */
export function nextSentence(
  sources: readonly SentenceSource[],
  seed: string,
  state: SentenceDeckState | null,
): { item: QuickSentenceItem; state: SentenceDeckState } | null {
  const unique = dedupeSentences(sources);
  if (unique.length === 0) return null;
  const ids = unique.map((s) => s.sourceQuestionId);
  const byId = new Map(unique.map((s) => [s.sourceQuestionId, s]));

  let order: string[];
  let index: number;
  let cycle: number;
  const lastId = state?.lastId ?? null;
  const stateValid =
    state !== null &&
    state.order.length === ids.length &&
    state.order.every((id) => byId.has(id)) &&
    state.index < state.order.length;
  if (stateValid) {
    ({ order, index, cycle } = state);
  } else {
    cycle = state ? state.cycle + 1 : 0;
    order = cycleOrder(ids, seed, cycle, lastId);
    index = 0;
  }

  const id = order[index];
  const source = byId.get(id) as SentenceSource;
  return {
    item: toQuickSentenceItem(source),
    state: { order, index: index + 1, cycle, lastId: id },
  };
}
