"use client";
// Xếp câu nhanh (REQ-12): dòng câu có ô + ngân hàng thẻ chỉ gồm thẻ của chính câu (C-4).
// - Chạm/chuột/bàn phím (thẻ là <button>): bấm thẻ ở ngân hàng → đặt vào ô trống đầu tiên;
//   bấm thẻ trong ô → trả về ngân hàng.
// - Đủ thẻ thì chấm: đúng → đọc câu qua useGameAudio (playText, MG-01), xe tiến, câu kế;
//   sai → rung, mất combo, bé sửa tiếp (thẻ giữ nguyên chỗ).
// - Thưởng tốc độ: tính từ lúc hiện câu (sau Go!) đến lúc xếp đúng, không tính lúc dừng.
// Không chữ tiếng Việt hiển thị trong vùng đề/thẻ.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { QuickSentenceItem } from "@/types/games";
import {
  buildTiles,
  isCorrectOrder,
  nextSentence,
  type SentenceDeckState,
  type SentenceSource,
  type SentenceTile,
} from "@/lib/games/quickSentences";

/** Nhịp ngắn hiện câu đúng (sau khi đọc xong) rồi sang câu kế. */
const NEXT_ITEM_MS = 600;

export interface QuickSentencesAudio {
  play: (text: string) => Promise<unknown>;
  playing: boolean;
}

interface QuickSentencesBoardProps {
  sources: readonly SentenceSource[];
  /** Seed của lượt. Màn chơi đặt key theo seed nên Chơi lại dựng lại từ câu 0. */
  seed: string;
  /** true khi đã "Go!", chưa hết giờ, không tạm dừng. */
  active: boolean;
  /** Đọc câu khi xếp đúng (theo nút âm thanh của trang). */
  speakOnCorrect: boolean;
  reducedMotion: boolean;
  audio: QuickSentencesAudio;
  getPlayElapsedMs: () => number;
  onAnswer: (correct: boolean, responseMs: number) => void;
}

interface Round {
  item: QuickSentenceItem;
  deck: SentenceDeckState;
  tiles: SentenceTile[];
}

function makeRound(
  sources: readonly SentenceSource[],
  seed: string,
  deck: SentenceDeckState | null,
  index: number,
): Round | null {
  const next = nextSentence(sources, seed, deck);
  if (!next) return null;
  return { item: next.item, deck: next.state, tiles: buildTiles(next.item, `${seed}:${index}`) };
}

export function QuickSentencesBoard({
  sources,
  seed,
  active,
  speakOnCorrect,
  reducedMotion,
  audio,
  getPlayElapsedMs,
  onAnswer,
}: QuickSentencesBoardProps) {
  const [index, setIndex] = useState(0);
  const [round, setRound] = useState<Round | null>(() => makeRound(sources, seed, null, 0));
  /** Ô thứ i chứa tileId nào (null = trống). */
  const [slots, setSlots] = useState<(string | null)[]>(() => (round ? round.tiles.map(() => null) : []));
  const [solved, setSolved] = useState(false);
  const [shaking, setShaking] = useState(false);
  const markRef = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  /** Giữ tiêu điểm bàn phím sau khi thẻ đổi chỗ (nút cũ bị thay bằng chỗ trống). */
  const focusRef = useRef<{ kind: "bank"; tileId?: string } | { kind: "slot"; index: number } | null>(null);
  const { play, playing } = audio;

  const byId = useMemo(() => new Map((round?.tiles ?? []).map((t) => [t.tileId, t])), [round]);

  // Mốc tốc độ: lần đầu câu hiện khi đang chơi.
  useEffect(() => {
    if (active && markRef.current === null && !solved) markRef.current = getPlayElapsedMs();
  }, [active, index, solved, getPlayElapsedMs]);

  // Câu đúng: đọc xong (hoặc không đọc) → nhịp ngắn → câu kế.
  useEffect(() => {
    if (!solved || playing || !round) return;
    const id = window.setTimeout(() => {
      const nextIndex = index + 1;
      const next = makeRound(sources, seed, round.deck, nextIndex);
      markRef.current = null;
      setRound(next);
      setSlots(next ? next.tiles.map(() => null) : []);
      setSolved(false);
      setShaking(false);
      setIndex(nextIndex);
      const root = rootRef.current;
      const focusInside = !!root && (root.contains(document.activeElement) || document.activeElement === document.body);
      if (focusInside) focusRef.current = { kind: "bank" };
    }, NEXT_ITEM_MS);
    return () => window.clearTimeout(id);
  }, [solved, playing, round, index, sources, seed]);

  const grade = useCallback(
    (filled: string[]) => {
      if (!round) return;
      const arranged = filled.map((id) => byId.get(id) as SentenceTile);
      const correct = isCorrectOrder(round.item, arranged);
      if (correct) {
        const responseMs = markRef.current === null ? 0 : Math.max(0, getPlayElapsedMs() - markRef.current);
        onAnswer(true, responseMs);
        setSolved(true);
        if (speakOnCorrect) void play(round.item.text);
      } else {
        onAnswer(false, Number.NaN);
        setShaking(true);
        focusRef.current = { kind: "slot", index: filled.length - 1 };
      }
    },
    [round, byId, getPlayElapsedMs, onAnswer, speakOnCorrect, play]
  );

  function place(tileId: string) {
    if (!active || solved) return;
    const empty = slots.indexOf(null);
    if (empty < 0 || slots.includes(tileId)) return;
    const next = [...slots];
    next[empty] = tileId;
    setSlots(next);
    focusRef.current = { kind: "bank" };
    if (!next.includes(null)) grade(next as string[]);
  }

  function takeBack(slotIndex: number) {
    if (!active || solved || slots[slotIndex] === null) return;
    const tileId = slots[slotIndex] as string;
    const next = [...slots];
    next[slotIndex] = null;
    setSlots(next);
    setShaking(false);
    focusRef.current = { kind: "bank", tileId };
  }

  // Rung ngắn khi sai.
  useEffect(() => {
    if (!shaking) return;
    const id = window.setTimeout(() => setShaking(false), 450);
    return () => window.clearTimeout(id);
  }, [shaking]);

  // Chuyển tiêu điểm sau khi render (bàn phím không bị rơi về đầu trang).
  useEffect(() => {
    const want = focusRef.current;
    const root = rootRef.current;
    if (!want || !root) return;
    focusRef.current = null;
    let el: HTMLElement | null = null;
    if (want.kind === "slot") {
      el = root.querySelector<HTMLElement>(`[data-slot="${want.index}"]`);
    } else {
      if (want.tileId) el = root.querySelector<HTMLElement>(`[data-tile="${CSS.escape(want.tileId)}"]`);
      el ??= root.querySelector<HTMLElement>("[data-tile]:not([disabled])");
      el ??= root.querySelector<HTMLElement>("[data-slot]:not([disabled])");
    }
    el?.focus();
  });

  if (!round) return null;
  const used = new Set(slots.filter((s): s is string => s !== null));
  const tileBase =
    "eg-press flex min-h-[52px] min-w-[52px] items-center justify-center rounded-bubble border-2 px-3 py-1 text-2xl font-black sm:min-h-[64px] sm:px-5 sm:text-3xl lg:min-h-[72px] lg:text-4xl";

  return (
    <div ref={rootRef} className="flex h-full min-h-0 w-full flex-col gap-2 sm:gap-4">
      {/* Dòng câu có ô */}
      <div
        key={`row-${index}`}
        role="group"
        aria-label="Câu đang xếp"
        className={`flex min-h-0 flex-1 flex-wrap content-center items-center justify-center gap-2 rounded-card border-2 p-2 sm:gap-3 sm:p-4 ${
          solved ? "border-garden-grass bg-garden-mint" : "border-garden-line bg-garden-meadow"
        } ${shaking && !reducedMotion ? "eg-game-shake" : ""} ${solved && !reducedMotion ? "eg-game-pop" : ""}`}
      >
        {slots.map((tileId, i) => {
          const tile = tileId ? byId.get(tileId) : undefined;
          if (!tile) {
            return (
              <span
                key={`slot-${i}`}
                aria-hidden="true"
                className="flex min-h-[52px] min-w-[52px] items-center justify-center rounded-bubble border-2 border-dashed border-garden-grass/60 bg-white/60 px-4 sm:min-h-[64px] sm:min-w-[72px] lg:min-h-[72px]"
              />
            );
          }
          return (
            <button
              key={`slot-${i}`}
              type="button"
              data-slot={i}
              lang="en"
              onClick={() => takeBack(i)}
              disabled={!active || solved}
              className={`${tileBase} ${
                solved ? "border-garden-grass bg-white text-garden-deep" : "border-garden-line bg-white text-garden-ink shadow-press-soft"
              } disabled:cursor-default`}
            >
              {tile.text}
            </button>
          );
        })}
      </div>

      {/* Ngân hàng thẻ: chỉ thẻ của chính câu; thẻ đã đặt để lại chỗ trống giữ bố cục. */}
      <div
        role="group"
        aria-label="Thẻ chữ"
        className="flex shrink-0 flex-wrap items-center justify-center gap-2 sm:gap-3"
      >
        {round.tiles.map((t) =>
          used.has(t.tileId) ? (
            <span
              key={t.tileId}
              aria-hidden="true"
              className="flex min-h-[52px] min-w-[52px] items-center justify-center rounded-bubble border-2 border-transparent bg-garden-line/40 px-3 text-2xl font-black text-transparent sm:min-h-[64px] sm:px-5 sm:text-3xl lg:min-h-[72px] lg:text-4xl"
            >
              {t.text}
            </span>
          ) : (
            <button
              key={t.tileId}
              type="button"
              data-tile={t.tileId}
              lang="en"
              onClick={() => place(t.tileId)}
              disabled={!active || solved}
              className={`${tileBase} border-garden-amber bg-garden-sun text-garden-ink shadow-press-sun hover:brightness-105 disabled:opacity-60`}
            >
              {t.text}
            </button>
          )
        )}
      </div>
    </div>
  );
}
