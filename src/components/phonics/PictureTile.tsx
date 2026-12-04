"use client";
// Thẻ tranh chọn (Find / Odd one out). Nút chọn là <button aria-pressed> có tên
// truy cập = alt tiếng Anh của tranh; nút loa riêng ≥ 44×44.
// Trước khi chấm KHÔNG hiện chữ dưới tranh (REQ-6); chỉ chế độ thay thế (P-4)
// hoặc sau khi chấm mới hiện chữ.
import type { PhonicsOption } from "@/types/phonics";
import { fitWordStyle } from "./SoundCard";

export type PictureTileState = "idle" | "selected" | "correct" | "wrong" | "dimmed";

export interface PictureTileProps {
  option: PhonicsOption;
  state: PictureTileState;
  /** Hiện chữ từ dưới tranh (chế độ thay thế hoặc đã chấm). */
  showWord: boolean;
  /** Đã chấm: khóa chọn. */
  locked: boolean;
  /** Rung một lần (lựa chọn sai lần 1), chỉ khi không giảm chuyển động. */
  shake: boolean;
  onSelect: (optionId: string) => void;
  onPlay: (text: string) => void;
  playing: boolean;
  audioUnavailable: boolean;
  canPlay: boolean;
}

const TONE: Record<PictureTileState, string> = {
  idle: "border-garden-line bg-white",
  selected: "border-garden-deep bg-garden-mint",
  correct: "border-garden-grass bg-garden-mint",
  wrong: "border-garden-amber bg-garden-cream",
  dimmed: "border-garden-line bg-white opacity-70",
};

const STATE_SR: Partial<Record<PictureTileState, string>> = {
  correct: "đáp án đúng",
  wrong: "chưa đúng",
};

export function PictureTile({
  option,
  state,
  showWord,
  locked,
  shake,
  onSelect,
  onPlay,
  playing,
  audioUnavailable,
  canPlay,
}: PictureTileProps) {
  const speakerDisabled = audioUnavailable || !canPlay;
  return (
    <li
      className={`flex min-h-0 min-w-0 flex-col items-center gap-1 rounded-3xl border-4 p-1.5 transition-colors [container-type:inline-size] sm:p-2 ${TONE[state]} ${shake ? "eg-game-shake" : ""}`}
    >
      <button
        type="button"
        aria-pressed={state === "selected"}
        aria-disabled={locked || undefined}
        onClick={() => {
          if (!locked) onSelect(option.id);
        }}
        className={`relative flex min-h-11 w-full min-w-11 flex-1 flex-col items-center justify-center rounded-2xl focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-garden-deep ${locked ? "cursor-default" : "cursor-pointer"}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG tĩnh trong public, site xuất tĩnh */}
        <img
          src={option.asset}
          alt={option.alt}
          lang="en"
          draggable={false}
          className="min-h-0 w-full flex-1 object-contain"
        />
        {(state === "correct" || state === "wrong") && (
          <span
            aria-hidden="true"
            className={`absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full text-lg font-black text-white ${
              state === "correct" ? "bg-garden-grass" : "bg-garden-amber"
            }`}
          >
            {state === "correct" ? "✓" : "✗"}
          </span>
        )}
        {STATE_SR[state] && (
          <span lang="vi" className="sr-only">
            {` (${STATE_SR[state]})`}
          </span>
        )}
      </button>
      {showWord && (
        // DA-04: không cắt chữ; cỡ chữ co theo bề rộng thẻ (vd "volleyball", "question").
        <span lang="en" className="w-full text-center text-lg font-black leading-tight text-garden-ink sm:text-xl">
          <span className="inline-block" style={fitWordStyle(option.en)}>
            {option.en}
          </span>
        </span>
      )}
      <button
        type="button"
        onClick={() => onPlay(option.en)}
        disabled={speakerDisabled}
        aria-busy={playing}
        // CR-04: tên truy cập gồm từ (vd "Nghe từ kite") để phân biệt 3 loa; từ vốn
        // đã nghe được qua loa nên không lộ thêm. Dùng aria-label (không thêm chữ vào
        // DOM) để chữ dưới tranh vẫn ẩn trước khi chấm.
        aria-label={audioUnavailable ? `Không phát được âm thanh từ ${option.en}` : `Nghe từ ${option.en}`}
        className="eg-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-garden-sky text-xl text-garden-deep hover:bg-garden-mint disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span aria-hidden="true">{playing ? "🔈" : audioUnavailable ? "🔇" : "🔊"}</span>
      </button>
    </li>
  );
}
