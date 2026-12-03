"use client";
// Lật thẻ tìm cặp (REQ-10): lưới thẻ <button>, lật/khớp bằng logic thuần pairs.ts.
// Thẻ tranh chỉ có alt (tiếng Anh, từ dữ liệu bài) khi đã lật; tranh là <img src>.
// Khớp → màn chơi đọc từ qua useGameAudio (onMatch). Hết cặp → chia bàn mới.
// Đang đọc từ (reading) → khóa lật thẻ tới khi đọc xong (CR-01): giờ đứng lúc đọc.
// Không chữ tiếng Việt hiển thị trên thẻ.
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameWord, LessonSelection } from "@/types/games";
import { buildBoard, flipCard, hideMismatch, isFaceUp, type PairsState } from "@/lib/games/pairs";

/** Thời gian hai thẻ sai còn mở trước khi úp lại. */
const MISMATCH_SHOW_MS = 900;
/** Nhịp ngắn sau khi hết cặp rồi mới chia bàn mới. */
const NEXT_BOARD_MS = 600;

interface PairsBoardProps {
  pool: readonly GameWord[];
  selection: LessonSelection;
  /** Seed của lượt chơi. Màn chơi đặt key theo seed nên Chơi lại dựng bàn 0 mới. */
  seed: string;
  /** false khi chưa Go!, đang tạm dừng hoặc đã hết giờ. */
  active: boolean;
  /** true khi đang đọc từ (useGameAudio.playing): khóa lật thẻ tới khi đọc xong. */
  reading?: boolean;
  reducedMotion: boolean;
  /** Mỗi lần lật thẻ thứ hai: đúng (khớp) hay sai. */
  onAnswer: (correct: boolean) => void;
  /** Khớp một cặp: từ để đọc. */
  onMatch: (word: GameWord) => void;
}

export function PairsBoard({
  pool,
  selection,
  seed,
  active,
  reading = false,
  reducedMotion,
  onAnswer,
  onMatch,
}: PairsBoardProps) {
  const canFlip = active && !reading;
  const [boardIndex, setBoardIndex] = useState(0);
  const [state, setState] = useState<PairsState>(() => buildBoard(pool, selection, seed, 0));
  const [shakeIds, setShakeIds] = useState<string[]>([]);
  const timers = useRef<number[]>([]);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
  }, []);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach((id) => window.clearTimeout(id));
  }, []);

  // Hết cặp → chia bàn mới (seed mới nên thứ tự thẻ khác).
  useEffect(() => {
    if (!state.boardCleared) return;
    const id = window.setTimeout(() => {
      const next = boardIndex + 1;
      setBoardIndex(next);
      setState(buildBoard(pool, selection, seed, next));
    }, NEXT_BOARD_MS);
    return () => window.clearTimeout(id);
  }, [state.boardCleared, boardIndex, pool, selection, seed]);

  function onFlip(cardId: string) {
    if (!canFlip) return;
    const { state: next, result } = flipCard(state, cardId);
    if (result.kind === "ignored") return;
    setState(next);
    if (result.kind === "match") {
      onAnswer(true);
      onMatch(result.word);
    } else if (result.kind === "mismatch") {
      onAnswer(false);
      const ids = next.faceUp;
      setShakeIds(ids);
      later(() => {
        setState((s) => hideMismatch(s));
        setShakeIds([]);
      }, MISMATCH_SHOW_MS);
    }
  }

  const count = state.cards.length;
  // Dọc (điện thoại): 2 cột; rộng: 1 hàng thẻ chữ/tranh trộn trên 2 hàng.
  const wide = count <= 6 ? "sm:grid-cols-3 sm:grid-rows-2" : "sm:grid-cols-4 sm:grid-rows-2";
  const narrowRows = count <= 6 ? "grid-rows-3" : "grid-rows-4";

  return (
    <ul
      key={`${seed}:${boardIndex}`}
      className={`grid h-full min-h-0 w-full grid-cols-2 gap-2 sm:gap-3 ${narrowRows} ${wide} ${
        reducedMotion ? "" : "eg-game-pop"
      }`}
    >
      {state.cards.map((card, i) => {
        const up = isFaceUp(state, card.cardId);
        const matched = state.matched.includes(card.cardId);
        const shaking = shakeIds.includes(card.cardId);
        const motion = reducedMotion ? "" : shaking ? "eg-game-shake" : up ? "eg-game-flip" : "";
        const tone = matched
          ? "border-garden-grass bg-garden-mint"
          : up
            ? shaking
              ? "border-[#dd6b20] bg-garden-cream"
              : "border-garden-sun bg-white"
            : "border-garden-deep bg-garden-leaf hover:brightness-105";
        return (
          <li key={card.cardId} className="min-h-0">
            <button
              type="button"
              onClick={() => onFlip(card.cardId)}
              disabled={!canFlip && !up}
              aria-disabled={matched || undefined}
              // Úp: tên theo số thứ tự (không lộ đáp án); lật: tên là chữ hoặc alt tranh.
              aria-label={up ? undefined : `Thẻ số ${i + 1}`}
              className={`eg-press flex h-full min-h-[48px] w-full items-center justify-center overflow-hidden rounded-bubble border-4 p-1.5 shadow-press-soft ${tone} ${motion}`}
            >
              {!up ? (
                <span aria-hidden="true" className="text-3xl text-white/90 sm:text-4xl">
                  🌱
                </span>
              ) : card.face === "word" ? (
                <span lang="en" className="break-words text-center text-2xl font-black text-garden-ink sm:text-3xl">
                  {card.word.en}
                </span>
              ) : (
                // Tranh tĩnh trong /public/illustrations; img để không tối ưu SVG.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={card.word.asset}
                  alt={card.word.alt}
                  lang="en"
                  className="h-full max-h-full w-full object-contain"
                  draggable={false}
                />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
