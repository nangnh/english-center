"use client";
// Câu thiếu từ (REQ-13, C-5): câu có chỗ trống + tranh của từ bị che (luôn hiện, <img> có alt
// tiếng Anh) + 3 phương án là từ cùng bài.
// - Đúng → hiện câu đầy đủ, đọc câu qua useGameAudio (playText, MG-01), rồi câu kế.
// - Sai → rung, mất combo, phương án đó mờ đi; bé chọn tiếp.
// - Thưởng tốc độ: tính từ lúc hiện câu (sau Go!) đến lúc chọn đúng, không tính lúc dừng.
// Không chữ tiếng Việt hiển thị trong vùng đề/đáp án.
import { useEffect, useMemo, useRef, useState } from "react";
import type { MissingWordItem } from "@/types/games";
import {
  isCorrectChoice,
  maskSentence,
  missingWordItemId,
  nextMissingWord,
  pictureOf,
  type MissingWordSource,
} from "@/lib/games/missingWord";

/** Nhịp ngắn hiện câu đầy đủ (sau khi đọc xong) rồi sang câu kế. */
const NEXT_ITEM_MS = 700;

export interface MissingWordAudio {
  play: (text: string) => Promise<unknown>;
  playing: boolean;
}

interface MissingWordBoardProps {
  sources: readonly MissingWordSource[];
  /** Seed của lượt. Màn chơi đặt key theo seed nên Chơi lại dựng lại từ câu 0. */
  seed: string;
  active: boolean;
  /** Đọc câu đầy đủ khi chọn đúng (theo nút âm thanh của trang). */
  speakOnCorrect: boolean;
  reducedMotion: boolean;
  audio: MissingWordAudio;
  getPlayElapsedMs: () => number;
  onAnswer: (correct: boolean, responseMs: number) => void;
}

export function MissingWordBoard({
  sources,
  seed,
  active,
  speakOnCorrect,
  reducedMotion,
  audio,
  getPlayElapsedMs,
  onAnswer,
}: MissingWordBoardProps) {
  const [index, setIndex] = useState(0);
  const [item, setItem] = useState<MissingWordItem | null>(() => nextMissingWord(sources, `${seed}:0`, null));
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const markRef = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const { play, playing } = audio;

  // Nút vừa bấm bị khóa (sai/đúng) → đưa tiêu điểm bàn phím sang phương án còn chọn được.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !active) return;
    const current = document.activeElement;
    if (current && current !== document.body && !(root.contains(current) && (current as HTMLButtonElement).disabled)) return;
    root.querySelector<HTMLElement>("button:not([disabled])")?.focus();
  }, [index, wrong.length, active]);

  const masked = useMemo(() => (item ? maskSentence(item.text, item.blankWord) : null), [item]);
  const picture = useMemo(() => (item ? pictureOf(item) : null), [item]);

  useEffect(() => {
    if (active && markRef.current === null && !solved) markRef.current = getPlayElapsedMs();
  }, [active, index, solved, getPlayElapsedMs]);

  useEffect(() => {
    if (!solved || playing || !item) return;
    const id = window.setTimeout(() => {
      const nextIndex = index + 1;
      markRef.current = null;
      setWrong([]);
      setSolved(false);
      setIndex(nextIndex);
      setItem(nextMissingWord(sources, `${seed}:${nextIndex}`, missingWordItemId(item)));
    }, NEXT_ITEM_MS);
    return () => window.clearTimeout(id);
  }, [solved, playing, item, index, sources, seed]);

  function choose(option: string) {
    if (!active || !item || solved || wrong.includes(option)) return;
    const correct = isCorrectChoice(item, option);
    if (!correct) {
      onAnswer(false, Number.NaN);
      setWrong((w) => [...w, option]);
      return;
    }
    const responseMs = markRef.current === null ? 0 : Math.max(0, getPlayElapsedMs() - markRef.current);
    onAnswer(true, responseMs);
    setSolved(true);
    if (speakOnCorrect) void play(item.text);
  }

  if (!item || !masked) return null;

  return (
    <div ref={rootRef} className="flex h-full min-h-0 w-full flex-col gap-2 sm:gap-3 lg:flex-row lg:gap-5">
      {/* Tranh của từ bị che: luôn hiện (C-5). */}
      <div className="flex min-h-0 flex-1 items-center justify-center rounded-card border-2 border-garden-line bg-garden-meadow p-2 lg:w-1/3 lg:flex-none">
        {picture && (
          // Tranh tĩnh trong /public/illustrations; alt tiếng Anh từ dữ liệu bài.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={missingWordItemId(item)}
            src={picture.asset}
            alt={picture.alt}
            lang="en"
            draggable={false}
            className={`h-full max-h-full w-full object-contain ${reducedMotion ? "" : "eg-game-pop"}`}
          />
        )}
      </div>

      <div className="flex shrink-0 flex-col justify-center gap-2 sm:gap-3 lg:min-h-0 lg:flex-1 lg:gap-6">
        {/* Câu có chỗ trống; đúng thì hiện câu đầy đủ. */}
        <p
          lang="en"
          aria-live="polite"
          className={`rounded-bubble px-3 py-2 text-center text-2xl font-black leading-snug text-garden-ink sm:text-3xl lg:text-4xl [overflow-wrap:normal] ${
            solved ? "bg-garden-mint" : "bg-garden-cream"
          } ${solved && !reducedMotion ? "eg-game-pop" : ""}`}
        >
          {masked.before}
          {solved ? (
            <span className="text-garden-deep underline decoration-garden-grass decoration-4 underline-offset-4">
              {masked.original}
            </span>
          ) : (
            <>
              <span
                aria-hidden="true"
                className="mx-1 inline-block min-w-[3.5em] border-b-4 border-dashed border-garden-amber align-baseline"
              >
                &nbsp;
              </span>
              <span className="sr-only">___</span>
            </>
          )}
          {masked.after}
        </p>

        <ul key={index} className="flex shrink-0 flex-wrap justify-center gap-2 sm:gap-3">
          {item.options.map((o) => {
            const isWrong = wrong.includes(o);
            const isSolved = solved && isCorrectChoice(item, o);
            const tone = isSolved
              ? "border-garden-grass bg-garden-mint text-garden-deep"
              : isWrong
                ? "border-[#dd6b20] bg-garden-cream text-garden-soil opacity-60"
                : "border-garden-line bg-white text-garden-ink hover:bg-garden-mint";
            const motion = reducedMotion ? "" : isWrong ? "eg-game-shake" : isSolved ? "eg-game-pop" : "";
            return (
              <li key={o} className="min-w-[30%] flex-auto">
                <button
                  type="button"
                  lang="en"
                  onClick={() => choose(o)}
                  disabled={!active || isWrong || solved}
                  className={`eg-press flex min-h-[56px] w-full items-center justify-center rounded-bubble border-4 whitespace-nowrap px-2 py-2 text-lg font-black shadow-press-soft sm:min-h-[72px] sm:px-3 sm:text-2xl lg:text-xl ${tone} ${motion}`}
                >
                  {o}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
