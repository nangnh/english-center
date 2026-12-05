// Chọn từ nhiễu cho Luyện âm (REQ-3). Logic thuần, ổn định.
// Bảng loại trừ từng Unit (PhonicsUnitRule) là đầu vào, đến từ
// scripts/content/phonics-source.ts sau GATE-CONTENT (C-7); không nằm trong lib.

import type { PhonicsUnitRule } from "@/types/phonics";
import { stableShuffle } from "../shuffle";

/**
 * Từ có dùng được làm nhiễu "không có âm" của Unit không.
 * Sai nếu từ chứa một chuỗi chữ đích (không phân biệt hoa/thường) hoặc nằm
 * trong bảng loại trừ của Unit (âm đích viết khác chữ, cặp âm gần).
 */
export function isSafeDistractor(word: string, rule: PhonicsUnitRule): boolean {
  const w = word.trim().toLowerCase();
  if (w.length === 0) return false;
  if (rule.targetLetters.some((t) => t.length > 0 && w.includes(t.toLowerCase()))) {
    return false;
  }
  return !rule.excludedWords.some((x) => x.trim().toLowerCase() === w);
}

export interface DistractorCandidate {
  en: string;
  unit: number;
}

/**
 * Lọc nhiễu an toàn từ `pool` (bỏ từ của chính Unit, bỏ trùng theo `en`),
 * rồi xếp: từ của Unit < `preferUnitsBefore` trước, các Unit còn lại sau.
 * Mỗi nhóm xáo ổn định theo lessonId nên kết quả giống nhau mỗi lần chạy.
 * Unit 1–2 ít từ Unit trước nên tự dùng từ Unit sau.
 */
export function candidateDistractors<T extends DistractorCandidate>(
  pool: readonly T[],
  rule: PhonicsUnitRule,
  preferUnitsBefore: number
): T[] {
  const seen = new Set<string>();
  const safe: T[] = [];
  for (const c of pool) {
    const key = c.en.trim().toLowerCase();
    if (c.unit === rule.unit || seen.has(key)) continue;
    if (!isSafeDistractor(c.en, rule)) continue;
    seen.add(key);
    safe.push(c);
  }
  const before = safe.filter((c) => c.unit < preferUnitsBefore);
  const after = safe.filter((c) => c.unit >= preferUnitsBefore);
  return [
    ...stableShuffle(before, `${rule.lessonId}:before`),
    ...stableShuffle(after, `${rule.lessonId}:after`),
  ];
}
