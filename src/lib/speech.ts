// Web Speech API (speechSynthesis) tiếng Anh, tốc độ chậm (R5).
// Logic tách khỏi UI để test được bằng mock.

export interface SpeechEnv {
  synth: SpeechSynthesis | null;
  makeUtterance: (text: string) => SpeechSynthesisUtterance;
}

/** Lấy môi trường speech thực của trình duyệt, hoặc null nếu không có. */
export function getBrowserSpeechEnv(): SpeechEnv {
  if (
    typeof window === "undefined" ||
    typeof window.speechSynthesis === "undefined" ||
    typeof window.SpeechSynthesisUtterance === "undefined"
  ) {
    return { synth: null, makeUtterance: () => ({}) as SpeechSynthesisUtterance };
  }
  return {
    synth: window.speechSynthesis,
    makeUtterance: (text: string) => new window.SpeechSynthesisUtterance(text),
  };
}

const EN_LANG = /^en(-|$)/i;

/** Có giọng tiếng Anh dùng được không. */
export function hasEnglishVoice(env: SpeechEnv): boolean {
  if (!env.synth) return false;
  try {
    const voices = env.synth.getVoices();
    return voices.some((v) => EN_LANG.test(v.lang));
  } catch {
    return false;
  }
}

// Giọng "vui"/giọng máy cũ của macOS (Albert, Zarvox, Bahh…) và bộ Eloquence
// (Eddy, Flo, Grandpa…): nghe méo/lạ với trẻ. Chrome trên macOS xếp giọng theo
// bảng chữ cái nên "Albert" thường là en-US đầu tiên (lỗi giọng nam lạ, 29/11/2026).
const NOVELTY_VOICE =
  /^(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|pipe organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|princess|vicki|victoria|agnes|bruce|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;

// Giọng tự nhiên ưu tiên (Chrome/Edge/Safari phổ biến), theo thứ tự.
const PREFERRED_VOICE = [
  /microsoft (aria|jenny|ava|emma|ana)\b.*natural/i,
  /google us english/i,
  /^samantha\b/i,
  /^(ava|allison|susan|nicky|zoe)\b/i,
  /microsoft (aria|jenny|zira)\b/i,
];

function voiceScore(v: SpeechSynthesisVoice): number {
  let score = 0;
  if (/^en-US/i.test(v.lang)) score += 100;
  else if (/^en-GB/i.test(v.lang)) score += 50;
  const i = PREFERRED_VOICE.findIndex((re) => re.test(v.name));
  if (i >= 0) score += 40 - i * 5;
  if (v.default) score += 2;
  return score;
}

/**
 * Chọn giọng tiếng Anh tự nhiên nhất có trên máy: ưu tiên en-US, giọng trong
 * PREFERRED_VOICE; bỏ giọng vui/giọng máy (NOVELTY_VOICE). Nếu chỉ còn giọng
 * vui thì trả undefined để trình duyệt tự dùng giọng mặc định theo `lang`.
 */
export function pickEnglishVoice(
  env: SpeechEnv
): SpeechSynthesisVoice | undefined {
  if (!env.synth) return undefined;
  const candidates = env.synth
    .getVoices()
    .filter((v) => EN_LANG.test(v.lang) && !NOVELTY_VOICE.test(v.name));
  let best: SpeechSynthesisVoice | undefined;
  for (const v of candidates) {
    if (!best || voiceScore(v) > voiceScore(best)) best = v;
  }
  return best;
}

export type SpeakResult = "spoken" | "unavailable" | "error";

/**
 * Đọc một đoạn tiếng Anh. Hủy phát trước đó, tốc độ ~0.8.
 * Trả về trạng thái để UI quyết định hiển thị fallback.
 */
export function speak(env: SpeechEnv, text: string): SpeakResult {
  if (!env.synth || !hasEnglishVoice(env)) return "unavailable";
  try {
    env.synth.cancel(); // hủy phát trước đó
    const u = env.makeUtterance(text);
    u.lang = "en-US";
    u.rate = 0.8;
    const voice = pickEnglishVoice(env);
    if (voice) u.voice = voice;
    env.synth.speak(u);
    return "spoken";
  } catch {
    return "error";
  }
}

export function cancelSpeech(env: SpeechEnv): void {
  try {
    env.synth?.cancel();
  } catch {
    // bỏ qua
  }
}
