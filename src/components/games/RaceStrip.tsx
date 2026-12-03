// Dải đua: N nấc, xe tiến một nấc mỗi câu/cặp đúng, dừng ở cờ đích khi vượt.
// Trang trí (aria-hidden): điểm và số đúng được báo ở chỗ khác.
import { RaceKart } from "./RaceKart";

interface RaceStripProps {
  correctCount: number;
  /** Số nấc, thường TRACK_NODES[game]. */
  totalNodes: number;
  reducedMotion?: boolean;
  className?: string;
}

export function RaceStrip({ correctCount, totalNodes, reducedMotion = true, className = "" }: RaceStripProps) {
  const total = Math.max(1, Math.floor(totalNodes));
  const done = Math.min(total, Math.max(0, Math.floor(correctCount)));
  const pct = (done / total) * 100;
  const nodes = Array.from({ length: total }, (_, i) => i + 1);
  return (
    <div aria-hidden="true" className={`relative h-12 w-full ${className}`}>
      {/* Đường */}
      <div className="absolute inset-x-3 bottom-1.5 h-4 rounded-full bg-garden-sky">
        <div
          className="h-full rounded-full bg-garden-grass"
          style={{
            width: `${pct}%`,
            transition: reducedMotion ? undefined : "width 0.4s ease-out",
          }}
        />
        {/* Nấc */}
        {nodes.map((n) => {
          const left = (n / total) * 100;
          const isFinish = n === total;
          return (
            <span
              key={n}
              className={`absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full ${
                isFinish
                  ? "h-6 w-6 bg-garden-petal text-xs text-white"
                  : `h-3 w-3 ${n <= done ? "bg-white" : "bg-white/70 ring-2 ring-garden-line"}`
              }`}
              style={{ left: `${left}%` }}
            >
              {isFinish ? "🏁" : null}
            </span>
          );
        })}
      </div>
      {/* Xe */}
      <div
        className="absolute bottom-2 w-11 -translate-x-1/2"
        style={{
          left: `calc(0.75rem + (100% - 1.5rem) * ${done / total})`,
          transition: reducedMotion ? undefined : "left 0.4s ease-out",
        }}
      >
        <RaceKart className="h-auto w-full" />
      </div>
    </div>
  );
}
