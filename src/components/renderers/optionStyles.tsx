// Kiểu dáng chung cho ô đáp án (thiết kế màn làm bài trên Stitch):
// - Nhãn chữ A/B/C nằm trên viền, không che nội dung.
// - Đã nộp: đáp án đúng viền xanh + dấu tích; lựa chọn sai viền vàng nắng
//   + mầm lá (không dùng màu đỏ hay dấu X); các ô khác mờ đi.

export const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"];

export type OptionTone = "idle" | "selected" | "correct" | "wrong" | "faded";

export function optionTone(
  locked: boolean,
  selected: boolean,
  correct: boolean
): OptionTone {
  if (locked) {
    if (correct) return "correct";
    if (selected) return "wrong";
    return "faded";
  }
  return selected ? "selected" : "idle";
}

const TONE_CLASS: Record<OptionTone, string> = {
  idle: "border-garden-line bg-white hover:border-garden-grass hover:bg-garden-mint",
  selected: "border-garden-grass bg-garden-mint ring-4 ring-garden-grass/25",
  correct: "border-garden-grass bg-garden-mint ring-4 ring-garden-grass/25",
  wrong: "border-garden-sun bg-garden-cream ring-4 ring-garden-sun/30",
  faded: "border-garden-line bg-white opacity-60",
};

/** Ô đáp án dạng chữ (choice / listening). */
export function textTileClass(tone: OptionTone): string {
  return (
    "eg-tile relative w-full min-h-[64px] rounded-3xl border-[3px] px-5 py-4 pl-12 " +
    "text-left text-xl font-extrabold text-garden-ink transition-colors " +
    "disabled:cursor-default " +
    TONE_CLASS[tone]
  );
}

/** Ô đáp án dạng tranh (picture-choice). */
export function pictureTileClass(tone: OptionTone): string {
  return (
    "relative flex aspect-square w-full items-center justify-center rounded-3xl " +
    "border-[3px] p-3 transition-colors disabled:cursor-default " +
    TONE_CLASS[tone]
  );
}

/** Nhãn chữ cái tròn. Trang trí, ẩn khỏi trình đọc màn hình. */
export function LetterBadge({
  letter,
  tone,
  placement,
}: {
  letter: string;
  tone: OptionTone;
  placement: "inside" | "corner";
}) {
  const color =
    tone === "correct" || tone === "selected"
      ? "bg-garden-deep text-white"
      : tone === "wrong"
      ? "bg-garden-sun text-garden-ink"
      : "bg-[#e3ecf5] text-garden-ink";
  const pos =
    placement === "corner"
      ? "absolute -left-2 -top-2"
      : "absolute left-3 top-1/2 -translate-y-1/2";
  return (
    <span
      aria-hidden
      className={`${pos} flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-base font-black shadow ${color}`}
    >
      {letter}
    </span>
  );
}

/** Huy hiệu kết quả ở góc dưới phải (✓ hoặc mầm lá). */
export function ResultBadge({ tone }: { tone: OptionTone }) {
  if (tone !== "correct" && tone !== "wrong") return null;
  return (
    <span
      aria-hidden
      className={`absolute -bottom-2 -right-2 flex h-10 w-10 items-center justify-center rounded-full border-2 border-white text-lg font-black shadow ${
        tone === "correct" ? "bg-garden-deep text-white" : "bg-garden-sun text-garden-ink"
      }`}
    >
      {tone === "correct" ? "✓" : "🌱"}
    </span>
  );
}
