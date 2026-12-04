// Văn bản được phép phát trong Luyện âm (REQ-4, MG-01, C-1 = C).
// UI chỉ gọi playText(env, text) với văn bản trong spokenTextsOf(set) và
// không bao giờ với chữ/âm đứng riêng (isBareSound). Không phát âm ở đây.

import type { PhonicsSet } from "@/types/phonics";

export interface SpokenOptions {
  /**
   * Đọc to đề Find/Odd (C-8, C-10 đã duyệt). Mặc định false;
   * chỉ bật khi đề đã có mp3 (sau GATE-AUDIO).
   */
  readPrompts?: boolean;
}

/**
 * Mọi văn bản phát cho một bộ âm, không trùng, giữ thứ tự xuất hiện:
 * từ của Meet, từ trên mỗi tranh, (tùy chọn) đề bài.
 * Tiêu đề, tên bước, giải thích chỉ hiển thị, không đọc to.
 */
export function spokenTextsOf(set: PhonicsSet, options: SpokenOptions = {}): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (text: string) => {
    const t = text.trim();
    if (t.length === 0 || seen.has(t)) return;
    seen.add(t);
    out.push(t);
  };
  set.meet.forEach((w) => add(w.en));
  for (const item of set.items) {
    if (options.readPrompts) add(item.promptEn);
    item.options.forEach((o) => add(o.en));
  }
  return out;
}

/**
 * Chuỗi chỉ gồm chữ/âm đứng riêng (mỗi cụm chữ cái dài 1–2), vd "k", "sh",
 * "er", "/k/", "k, k". Những chuỗi này không được phát vì Web Speech/TTS sẽ
 * đọc tên chữ ("kay") thay cho âm.
 * `vocabulary`: từ vựng bài học có thật dài ≤ 2 chữ (vd "ox") không bị coi là
 * âm đứng riêng; so sánh không phân biệt hoa/thường.
 */
export function isBareSound(
  text: string,
  vocabulary: ReadonlySet<string> = new Set()
): boolean {
  if (vocabulary.has(text.trim().toLowerCase())) return false;
  const tokens = text.split(/[^A-Za-z]+/).filter((t) => t.length > 0);
  return tokens.length > 0 && tokens.every((t) => t.length <= 2);
}

/** Từ vựng (chữ thường) của một bộ âm: từ Meet và từ trên các tranh. */
export function vocabularyOf(set: PhonicsSet): Set<string> {
  const words = new Set<string>();
  set.meet.forEach((w) => words.add(w.en.trim().toLowerCase()));
  set.items.forEach((item) =>
    item.options.forEach((o) => words.add(o.en.trim().toLowerCase()))
  );
  return words;
}

/** Văn bản có được phép phát cho bộ âm này không (trong danh sách và không phải âm đứng riêng). */
export function isSpeakable(
  set: PhonicsSet,
  text: string,
  options: SpokenOptions = {}
): boolean {
  return (
    !isBareSound(text, vocabularyOf(set)) &&
    spokenTextsOf(set, options).includes(text.trim())
  );
}
