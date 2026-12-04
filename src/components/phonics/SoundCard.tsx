"use client";
// Thẻ âm mẫu (thiết kế B). Chữ đích tô màu đúng vị trí đã duyệt bằng
// segmentWord (marks từ dữ liệu, không viết cứng). Chữ/âm đích chỉ hiển thị,
// KHÔNG phát (C-1 = C); chỉ phát cả từ qua onPlay (usePhonicsAudio).
//  - full: bước Meet, chữ đích to + mỗi từ có tranh, chữ tô và nút loa.
//  - compact: luôn ở trên ở Find/Odd, chữ đích + chip từ bấm để nghe lại (P-3).
import { segmentWord } from "@/lib/phonics/marks";
import type { CSSProperties } from "react";
import type { PhonicsMeetWord } from "@/types/phonics";

/**
 * Cỡ chữ co theo bề rộng ô chứa (container query, đơn vị cqi) để từ dài như
 * "grandmother", "volleyball" hiện đủ, không cắt, không ngắt giữa chữ (DA-01, DA-04).
 * Tối đa 1em (cỡ chữ của phần tử cha); 0.64em ≈ bề rộng trung bình một chữ font-black (đo: grandmother 0.66, thirteen 0.56).
 * Ô chứa phải có `[container-type:inline-size]`.
 */
export function fitWordStyle(word: string): CSSProperties {
  const n = Math.max(1, word.length);
  return { fontSize: `min(1em, calc(98cqi / ${(n * 0.64).toFixed(2)}))`, whiteSpace: "nowrap" };
}

/**
 * Lưới bước Meet theo số từ (DA-01): dưới 640px, 4 từ → 2×2; 3 từ có từ dài
 * hơn 7 chữ → 2 cột, từ cuối chiếm cả hàng. Từ 640px: mọi từ một hàng.
 */
export function meetGridLayout(words: readonly { en: string }[]): {
  ul: string;
  lastSpan: boolean;
} {
  const n = words.length;
  const long = words.some((w) => w.en.length > 7);
  if (n === 4) return { ul: "grid-cols-2 sm:grid-cols-4", lastSpan: false };
  if (n === 3) {
    return long
      ? { ul: "grid-cols-2 sm:grid-cols-3", lastSpan: true }
      : { ul: "grid-cols-3", lastSpan: false };
  }
  if (n === 2) return { ul: "grid-cols-2", lastSpan: false };
  return { ul: "grid-cols-1", lastSpan: false };
}

export interface SoundCardProps {
  sound: string;
  words: PhonicsMeetWord[];
  variant: "full" | "compact";
  onPlay: (text: string) => void;
  playingText: string | null;
  /** Chế độ thay thế (P-4): nút loa mờ, có nhãn; chữ vẫn hiện. */
  audioUnavailable: boolean;
  canPlay: (text: string) => boolean;
}

export function HighlightedWord({ word }: { word: PhonicsMeetWord }) {
  return (
    <span lang="en">
      {segmentWord(word.en, word.marks).map((seg, i) =>
        seg.marked ? (
          // DA-02: garden-deep #086b43 (6.57:1 trên trắng, ≈5.9:1 trên sky), giữ gạch chân.
          <mark key={i} className="bg-transparent text-garden-deep underline decoration-4 underline-offset-4">
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </span>
  );
}

function speakerLabel(en: string, unavailable: boolean): string {
  return unavailable ? `Không phát được âm thanh: ${en}` : `Nghe từ: ${en}`;
}

export function SoundCard({
  sound,
  words,
  variant,
  onPlay,
  playingText,
  audioUnavailable,
  canPlay,
}: SoundCardProps) {
  const letterBox = (
    <span
      lang="en"
      aria-hidden={variant === "compact" ? true : undefined}
      className={`flex shrink-0 items-center justify-center rounded-3xl bg-garden-mint font-black text-garden-deep ${
        variant === "full"
          ? "h-[clamp(64px,14dvh,120px)] w-[clamp(64px,14dvh,120px)] text-[clamp(2.5rem,9dvh,5rem)]"
          : "h-12 w-12 text-3xl"
      }`}
    >
      {sound}
    </span>
  );

  const grid = meetGridLayout(words);

  if (variant === "compact") {
    return (
      <section
        aria-label="Từ mẫu"
        className="flex items-center gap-2 rounded-3xl border-2 border-garden-line bg-white p-2"
      >
        {letterBox}
        <ul className="flex min-w-0 flex-1 flex-wrap gap-1">
          {words.map((w) => {
            const disabled = audioUnavailable || !canPlay(w.en);
            const playing = playingText === w.en;
            return (
              <li key={w.en}>
                <button
                  type="button"
                  onClick={() => onPlay(w.en)}
                  disabled={disabled}
                  aria-busy={playing}
                  aria-label={speakerLabel(w.en, audioUnavailable)}
                  className="eg-press group inline-flex min-h-11 min-w-11 items-center gap-1 rounded-full border-2 border-garden-line bg-white px-3 text-lg font-extrabold text-garden-ink hover:bg-garden-mint disabled:cursor-not-allowed"
                >
                  {/* DA-06: chữ giữ đủ đậm khi không có âm thanh; chỉ biểu tượng loa mờ. */}
                  <HighlightedWord word={w} />
                  <span aria-hidden="true" className="text-sm group-disabled:opacity-50">
                    {playing ? "🔈" : audioUnavailable ? "🔇" : "🔊"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  return (
    <section
      aria-label="Từ mẫu"
      className="flex min-h-0 flex-1 flex-col items-center gap-2 rounded-card border-2 border-garden-line bg-white p-3"
    >
      {letterBox}
      <ul className={`grid min-h-0 w-full flex-1 auto-rows-fr gap-2 ${grid.ul}`}>
        {words.map((w, i) => {
          const disabled = audioUnavailable || !canPlay(w.en);
          const playing = playingText === w.en;
          return (
            <li
              key={w.en}
              className={`flex min-h-0 min-w-0 flex-col items-center gap-1 rounded-3xl bg-garden-sky p-2 [container-type:inline-size] ${
                grid.lastSpan && i === words.length - 1 ? "col-span-2 sm:col-span-1" : ""
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- SVG tĩnh trong public, site xuất tĩnh */}
              <img src={w.asset} alt={w.alt} lang="en" className="min-h-0 w-full flex-1 object-contain" />
              <span className="w-full text-center text-xl font-black leading-tight text-garden-ink sm:text-2xl">
                <span className="inline-block" style={fitWordStyle(w.en)}>
                  <HighlightedWord word={w} />
                </span>
              </span>
              <button
                type="button"
                onClick={() => onPlay(w.en)}
                disabled={disabled}
                aria-busy={playing}
                aria-label={speakerLabel(w.en, audioUnavailable)}
                className="eg-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-xl text-garden-deep shadow-press-soft hover:bg-garden-mint disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span aria-hidden="true">{playing ? "🔈" : audioUnavailable ? "🔇" : "🔊"}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
