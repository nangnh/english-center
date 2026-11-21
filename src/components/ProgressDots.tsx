// Tiến độ dạng hạt mầm → bông hoa (thiết kế màn làm bài).
// Hiển thị một chặng 5 câu; phần chữ "Câu x/y" đi kèm để rõ nghĩa.

interface ProgressDotsProps {
  /** Vị trí câu hiện tại trong chặng (0-based). */
  current: number;
  /** Số câu trong chặng (thường 5). */
  size: number;
  /** Số câu đã nộp trong chặng (để tô hoa). */
  answeredInStage: number;
  label: string;
}

export function ProgressDots({ current, size, answeredInStage, label }: ProgressDotsProps) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1">
      <div
        className="flex items-center gap-1.5 rounded-full border border-garden-line bg-garden-mint px-2.5 py-1.5 sm:gap-2 sm:px-3"
        aria-hidden
      >
        {Array.from({ length: size }, (_, i) => {
          if (i === current) {
            return (
              <span
                key={i}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-garden-deep text-sm ring-4 ring-garden-grass/30"
              >
                🌱
              </span>
            );
          }
          if (i < answeredInStage) {
            return (
              <span
                key={i}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-sm shadow-sm"
              >
                🌸
              </span>
            );
          }
          return (
            <span
              key={i}
              className="h-6 w-6 rounded-full border-2 border-dashed border-[#a9bdb1] bg-white/70"
            />
          );
        })}
      </div>
      <span className="text-center text-xs font-black tracking-wide text-garden-deep">
        {label}
      </span>
    </div>
  );
}
