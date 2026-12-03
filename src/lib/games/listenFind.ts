// Nghe và tìm: logic thuần (C-7, REQ-11). Nghe target.en, chọn tranh trong options.
import type { GameWord, ListenFindItem } from "@/types/games";
import { stableShuffle } from "@/lib/shuffle";
import { pickDistinct, wordsOf } from "./lessonPool";

/**
 * Số tranh mỗi câu (C-7, ĐỀ XUẤT chờ GATE-CONTENT): 3 tranh cùng bài với từ được đọc,
 * cả ở chế độ Trộn (lesson-13: từ đúng + 2 trong 3 từ còn lại). REQ-11 cho phép 3–4.
 */
export const LISTEN_FIND_OPTION_COUNT = 3;

/** Id câu theo từ đích; hai câu liền nhau không cùng id. */
export function listenFindItemId(word: GameWord): string {
  return `${word.lessonId}/${word.en}`;
}

/**
 * Câu kế tiếp: chọn từ đích theo seed (khác câu trước `prevId` khi pool có > 1 từ),
 * nhiễu là từ khác của cùng bài, không trùng, không dễ nhầm tranh với từ đích/với nhau.
 * Pool rỗng → null.
 */
export function nextItem(
  pool: readonly GameWord[],
  seed: string,
  prevId?: string | null,
): ListenFindItem | null {
  if (pool.length === 0) return null;
  const order = stableShuffle([...pool], `${seed}:target`);
  const target = order.find((w) => listenFindItemId(w) !== prevId) ?? order[0];

  // Nhiễu cùng bài (C-7): ưu tiên từ trong pool, bổ sung từ LESSONS của chính bài đó.
  const sameLesson = [
    ...pool.filter((w) => w.lessonId === target.lessonId),
    ...wordsOf(target.lessonId),
  ];
  const distractors = pickDistinct(
    stableShuffle(sameLesson, `${seed}:distractors`),
    LISTEN_FIND_OPTION_COUNT - 1,
    [target],
  );

  return {
    kind: "listen-find",
    itemId: listenFindItemId(target),
    target,
    options: stableShuffle([target, ...distractors], `${seed}:options`),
  };
}

/** Đúng khi tranh chọn là tranh của từ được đọc. */
export function judge(item: ListenFindItem, chosen: GameWord | string): boolean {
  const en = typeof chosen === "string" ? chosen : chosen.en;
  const asset = typeof chosen === "string" ? item.target.asset : chosen.asset;
  return en === item.target.en && asset === item.target.asset;
}
