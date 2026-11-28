// Đồng hồ vòng có chữ số mm:ss. Không chỉ dựa vào màu: luôn có số, và nhãn chữ khi sắp hết giờ.
interface TimerRingProps {
  remainingSeconds: number;
  totalSeconds: number;
}

const R = 38;
const C = 2 * Math.PI * R;

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function TimerRing({ remainingSeconds, totalSeconds }: TimerRingProps) {
  const ratio = totalSeconds > 0 ? Math.min(1, Math.max(0, remainingSeconds / totalSeconds)) : 0;
  const low = remainingSeconds <= 60;
  const m = Math.floor(remainingSeconds / 60);
  const s = Math.floor(remainingSeconds % 60);
  return (
    <div className="flex flex-col items-center">
      {/* aria-live tắt: đọc theo mốc ở vùng riêng, không đọc mỗi giây */}
      <div
        role="timer"
        aria-live="off"
        aria-label={`Còn lại ${m} phút ${s} giây`}
        className="relative h-[76px] w-[76px] rounded-full bg-white shadow-sm"
      >
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden focusable="false">
          <circle cx="50" cy="50" r={R} fill="none" stroke="#d9e6dd" strokeWidth="9" />
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke={low ? "#b7791f" : "#2f855a"}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={low ? `${C * ratio} ${C}` : C}
            strokeDashoffset={low ? 0 : C * (1 - ratio)}
          />
        </svg>
        <span
          aria-hidden
          className="absolute inset-0 flex items-center justify-center text-xs font-black tabular-nums text-garden-ink"
        >
          {formatClock(remainingSeconds)}
        </span>
      </div>
      {low && (
        <span aria-hidden className="mt-0.5 text-xs font-black text-garden-amber">
          Sắp hết giờ
        </span>
      )}
    </div>
  );
}
