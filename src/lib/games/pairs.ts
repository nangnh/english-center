// Lật thẻ tìm cặp: logic thuần (C-8, REQ-10). Từ và tranh chỉ lấy từ pool LESSONS.
import type { GameWord, LessonSelection, PairCard } from "@/types/games";
import { stableShuffle } from "@/lib/shuffle";
import { pickDistinct } from "./lessonPool";

/**
 * Số cặp mỗi bàn (C-8, chờ GATE-CONTENT):
 * - Một bài: mọi từ của bài (3 cặp; lesson-13 có 4 từ → 4 cặp), tối đa SINGLE_LESSON_MAX_PAIRS.
 * - Trộn: MIX_PAIRS cặp, từ khác nhau, không có hai tranh dễ nhầm (ít từ hơn thì dùng hết).
 */
export const SINGLE_LESSON_MAX_PAIRS = 4;
export const MIX_PAIRS = 4;

/** Số thẻ mở tối đa cùng lúc. */
export const MAX_FACE_UP = 2;

/** Chọn từ cho một bàn. Luôn bỏ từ trùng chữ và cặp tranh dễ nhầm. */
export function pickBoardWords(
  pool: readonly GameWord[],
  selection: LessonSelection,
  seed: string,
): GameWord[] {
  if (selection === "mix") {
    return pickDistinct(stableShuffle([...pool], `${seed}:pick`), MIX_PAIRS);
  }
  return pickDistinct(pool, SINGLE_LESSON_MAX_PAIRS);
}

/** Bàn thẻ: mỗi từ đúng một thẻ chữ và một thẻ tranh, trộn theo seed. */
export function dealBoard(words: readonly GameWord[], seed: string): PairCard[] {
  const seen = new Set<string>();
  const cards: PairCard[] = [];
  for (const word of words) {
    if (seen.has(word.en)) continue;
    seen.add(word.en);
    cards.push(
      { kind: "pair-card", cardId: `${word.en}:word`, pairKey: word.en, face: "word", word },
      { kind: "pair-card", cardId: `${word.en}:picture`, pairKey: word.en, face: "picture", word },
    );
  }
  return stableShuffle(cards, `${seed}:deal`);
}

/** Dựng bàn thứ `boardIndex` (0, 1, …) của lượt; bàn mới dùng seed mới nên trộn lại (C-8). */
export function buildBoard(
  pool: readonly GameWord[],
  selection: LessonSelection,
  seed: string,
  boardIndex: number,
): PairsState {
  const boardSeed = `${seed}:board:${boardIndex}`;
  return createPairsState(dealBoard(pickBoardWords(pool, selection, boardSeed), boardSeed));
}

/** Trạng thái một bàn (bất biến). */
export interface PairsState {
  cards: PairCard[];
  /** Thẻ đang mở mà chưa khớp (0–2). */
  faceUp: string[];
  /** Thẻ đã khớp, luôn mở, không lật lại được. */
  matched: string[];
  /** Đã tìm hết cặp của bàn → UI chia bàn mới. */
  boardCleared: boolean;
}

export function createPairsState(cards: PairCard[]): PairsState {
  return { cards, faceUp: [], matched: [], boardCleared: cards.length === 0 };
}

/**
 * Kết quả lật:
 * - "ignored": không lật được (thẻ không có, đã mở, đã khớp, hoặc đã mở 2 thẻ).
 * - "first": mở thẻ thứ nhất.
 * - "match": thẻ chữ X + thẻ tranh X → hai thẻ ở lại mở; `word` là từ để đọc.
 * - "mismatch": không khớp → hai thẻ vẫn mở cho tới khi UI gọi hideMismatch.
 */
export type FlipResult =
  | { kind: "ignored" }
  | { kind: "first" }
  | { kind: "match"; word: GameWord }
  | { kind: "mismatch" };

export function isMatch(a: PairCard, b: PairCard): boolean {
  return a.cardId !== b.cardId && a.pairKey === b.pairKey && a.face !== b.face;
}

export function flipCard(
  state: PairsState,
  cardId: string,
): { state: PairsState; result: FlipResult } {
  const card = state.cards.find((c) => c.cardId === cardId);
  if (
    !card ||
    state.boardCleared ||
    state.faceUp.length >= MAX_FACE_UP ||
    state.faceUp.includes(cardId) ||
    state.matched.includes(cardId)
  ) {
    return { state, result: { kind: "ignored" } };
  }
  if (state.faceUp.length === 0) {
    return { state: { ...state, faceUp: [cardId] }, result: { kind: "first" } };
  }
  const first = state.cards.find((c) => c.cardId === state.faceUp[0]);
  if (first && isMatch(first, card)) {
    const matched = [...state.matched, first.cardId, card.cardId];
    return {
      state: {
        ...state,
        faceUp: [],
        matched,
        boardCleared: matched.length === state.cards.length,
      },
      result: { kind: "match", word: card.word },
    };
  }
  return {
    state: { ...state, faceUp: [...state.faceUp, cardId] },
    result: { kind: "mismatch" },
  };
}

/** Úp lại hai thẻ không khớp (UI gọi sau một nhịp ngắn). */
export function hideMismatch(state: PairsState): PairsState {
  return state.faceUp.length === 0 ? state : { ...state, faceUp: [] };
}

export function isFaceUp(state: PairsState, cardId: string): boolean {
  return state.faceUp.includes(cardId) || state.matched.includes(cardId);
}
