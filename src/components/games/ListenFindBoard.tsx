"use client";
// Nghe và tìm (REQ-11): nghe từ (qua useGameAudio → playText, MG-01), chọn 1 trong 3 tranh.
// - Tự phát khi vào câu, chỉ sau "Go!" (active) và khi âm thanh bật; nút nghe lại luôn có.
// - Đang phát → khóa chọn tranh tới khi phát xong (CR-01); nút nghe lại vẫn bấm được.
// - Thưởng tốc độ tính từ lúc phát xong (onEnded → playing=false), đồng hồ đứng lúc phát.
// - Không phát được ('unavailable') → chế độ chữ: hiện chính từ, không trừ điểm/giờ.
// Không chữ tiếng Việt hiển thị trong vùng đề/đáp án.
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameWord, ListenFindItem } from "@/types/games";
import { nextItem } from "@/lib/games/listenFind";

/** Nhịp ngắn hiện tranh đúng rồi sang câu mới. */
const NEXT_ITEM_MS = 500;

export interface ListenFindAudio {
  play: (text: string) => Promise<unknown>;
  stop: () => void;
  playing: boolean;
  unavailable: boolean;
}

interface ListenFindBoardProps {
  pool: readonly GameWord[];
  /** Seed của lượt chơi. Màn chơi đặt key theo seed nên Chơi lại dựng lại từ câu 0. */
  seed: string;
  /** true khi đã "Go!", chưa hết giờ, không tạm dừng (bởi bé hoặc tab ẩn). */
  active: boolean;
  /** Tự phát khi vào câu (theo nút âm thanh của trang). */
  autoPlay: boolean;
  reducedMotion: boolean;
  audio: ListenFindAudio;
  /** Thời gian chơi hoạt động hiện tại (ms), không tính lúc dừng/lúc phát. */
  getPlayElapsedMs: () => number;
  onAnswer: (correct: boolean, responseMs: number) => void;
}

export function ListenFindBoard({
  pool,
  seed,
  active,
  autoPlay,
  reducedMotion,
  audio,
  getPlayElapsedMs,
  onAnswer,
}: ListenFindBoardProps) {
  const [index, setIndex] = useState(0);
  const [item, setItem] = useState<ListenFindItem | null>(() => nextItem(pool, `${seed}:0`, null));
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState<string | null>(null);

  /** Mốc bắt đầu tính tốc độ (playElapsedMs lúc phát xong / lúc hiện câu). */
  const markRef = useRef<number | null>(null);
  /** Đang chờ lượt phát hiện tại kết thúc để đặt mốc. */
  const awaitingEndRef = useRef(false);
  /** Câu đã tự phát (để không phát lại khi tạm dừng rồi tiếp tục). */
  const autoPlayedRef = useRef<number | null>(null);
  const { play, playing } = audio;

  const playTarget = useCallback(() => {
    if (!item) return;
    awaitingEndRef.current = true;
    void play(item.target.en);
  }, [item, play]);

  // Vào câu (sau Go!): tự phát một lần; tắt âm thanh thì tính mốc ngay.
  useEffect(() => {
    if (!active || !item || autoPlayedRef.current === index) return;
    autoPlayedRef.current = index;
    if (autoPlay) {
      playTarget();
    } else {
      markRef.current = getPlayElapsedMs();
    }
  }, [active, item, index, autoPlay, playTarget, getPlayElapsedMs]);

  // Phát xong (onEnded: ended/error/timeout/stopped/unavailable) → đặt mốc tốc độ.
  useEffect(() => {
    if (playing || !awaitingEndRef.current) return;
    awaitingEndRef.current = false;
    markRef.current = getPlayElapsedMs();
  }, [playing, getPlayElapsedMs]);

  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    []
  );

  function choose(option: GameWord) {
    // Đang phát: chưa cho chọn (bàn khóa), tránh trả lời trong lúc giờ đứng.
    if (!active || playing || !item || solved || wrong.includes(option.en)) return;
    // Mốc đặt lúc phát xong; chưa có mốc (hiếm, ngay trước effect) thì tính 0.
    const responseMs =
      awaitingEndRef.current || markRef.current === null
        ? 0
        : Math.max(0, getPlayElapsedMs() - markRef.current);
    const correct = option.en === item.target.en && option.asset === item.target.asset;
    onAnswer(correct, responseMs);
    if (!correct) {
      setWrong((w) => [...w, option.en]);
      return;
    }
    setSolved(option.en);
    const prevId = item.itemId;
    const nextIndex = index + 1;
    timer.current = window.setTimeout(() => {
      timer.current = null;
      markRef.current = null;
      awaitingEndRef.current = false;
      setWrong([]);
      setSolved(null);
      setIndex(nextIndex);
      setItem(nextItem(pool, `${seed}:${nextIndex}`, prevId));
    }, NEXT_ITEM_MS);
  }

  if (!item) return null;
  const textMode = audio.unavailable;

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-2 sm:gap-3">
      <div className="flex shrink-0 items-center justify-center gap-3">
        <button
          type="button"
          onClick={playTarget}
          disabled={!active}
          aria-label="Nghe lại"
          title="Nghe lại"
          className={`eg-press flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#4299e1] text-2xl text-white shadow-[0_4px_0_#2b6cb0] disabled:opacity-50 ${
            audio.playing && !reducedMotion ? "animate-pulse" : ""
          }`}
        >
          <span aria-hidden="true">🔊</span>
        </button>
        {textMode && (
          <p
            lang="en"
            aria-live="polite"
            className="min-w-0 truncate rounded-bubble bg-garden-cream px-4 py-1.5 text-3xl font-black text-garden-ink"
          >
            {item.target.en}
          </p>
        )}
      </div>
      <ul
        key={index}
        aria-busy={playing || undefined}
        className={`grid min-h-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3 ${
          item.options.length <= 2 ? "grid-rows-2" : "grid-rows-3"
        } sm:grid-rows-1 ${reducedMotion ? "" : "eg-game-pop"}`}
      >
        {item.options.map((o) => {
          const isWrong = wrong.includes(o.en);
          const isSolved = solved === o.en;
          const tone = isSolved
            ? "border-garden-grass bg-garden-mint"
            : isWrong
              ? "border-[#dd6b20] bg-garden-cream opacity-60"
              : "border-garden-line bg-white hover:bg-garden-mint";
          const motion = reducedMotion ? "" : isWrong ? "eg-game-shake" : isSolved ? "eg-game-pop" : "";
          return (
            <li key={o.en} className="min-h-0">
              <button
                type="button"
                onClick={() => choose(o)}
                disabled={!active || playing || isWrong}
                className={`eg-press flex h-full min-h-[48px] w-full items-center justify-center overflow-hidden rounded-bubble border-4 p-2 shadow-press-soft ${tone} ${motion}`}
              >
                {/* Tranh tĩnh trong /public/illustrations; tên truy cập là alt tiếng Anh. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={o.asset}
                  alt={o.alt}
                  lang="en"
                  className="h-full max-h-full w-full object-contain"
                  draggable={false}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
