// Vòng giờ của Góc chơi: số giây ở giữa, vòng co dần; còn ≤ 10 giây thì đổi cam
// và rung nhẹ (tắt khi giảm chuyển động). role="timer", aria-live="off";
// mốc ít giờ báo một lần qua vùng aria-live polite.
import { LOW_TIME_SECONDS, TURN_SECONDS } from "@/lib/games/rules";
import { timerAriaLabelVi } from "@/lib/games/strings";

interface GameClockProps {
  remainingSeconds: number;
  isLow: boolean;
  totalSeconds?: number;
  reducedMotion?: boolean;
  className?: string;
}

const R = 40;
const C = 2 * Math.PI * R;

export function GameClock({
  remainingSeconds,
  isLow,
  totalSeconds = TURN_SECONDS,
  reducedMotion = true,
  className = "",
}: GameClockProps) {
  const secs = Math.max(0, Math.ceil(remainingSeconds));
  const ratio = totalSeconds > 0 ? Math.min(1, Math.max(0, secs / totalSeconds)) : 0;
  const lowClass = isLow ? (reducedMotion ? "" : "eg-game-shake-loop") : "";
  return (
    <div className={`relative shrink-0 ${className}`}>
      <div
        role="timer"
        aria-live="off"
        aria-label={timerAriaLabelVi(secs)}
        className={`relative h-14 w-14 rounded-full bg-white sm:h-16 sm:w-16 ${lowClass}`}
      >
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true" focusable="false">
          <circle cx="50" cy="50" r={R} fill="none" stroke="#d9e6dd" strokeWidth="10" />
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke={isLow ? "#dd6b20" : "#2f855a"}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - ratio)}
            style={reducedMotion ? undefined : { transition: "stroke-dashoffset 0.25s linear" }}
          />
        </svg>
        <span
          aria-hidden="true"
          className={`absolute inset-0 flex items-center justify-center text-xl font-black tabular-nums ${
            isLow ? "text-[#c05621]" : "text-garden-ink"
          }`}
        >
          {secs}
        </span>
      </div>
      <span className="sr-only" aria-live="polite">
        {isLow ? timerAriaLabelVi(LOW_TIME_SECONDS) : ""}
      </span>
    </div>
  );
}
