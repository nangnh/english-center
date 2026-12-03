// Lớp phủ đếm ngược 3-2-1 rồi "Go!" (chuỗi từ strings.ts). Không đọc to (C-10).
import type { CountdownStep } from "@/types/games";
import { GAME_LINES_EN } from "@/lib/games/strings";

interface CountdownOverlayProps {
  /** Nhịp 3|2|1 từ ClockSnapshot.countdownStep; null khi không đếm. */
  step: CountdownStep | null;
  /** Hiện "Go!" ngắn sau nhịp 1 (do màn chơi điều khiển). */
  showGo?: boolean;
  reducedMotion?: boolean;
}

export function CountdownOverlay({ step, showGo = false, reducedMotion = true }: CountdownOverlayProps) {
  if (step === null && !showGo) return null;
  const label = step !== null ? String(step) : GAME_LINES_EN.go;
  return (
    <div
      className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 rounded-card bg-garden-sky/90"
      role="status"
      aria-live="assertive"
    >
      {step !== null && (
        <p lang="en" className="text-xl font-black text-garden-soil">
          {GAME_LINES_EN.ready}
        </p>
      )}
      <p
        key={label}
        lang="en"
        className={`text-7xl font-black tabular-nums text-garden-deep ${reducedMotion ? "" : "eg-game-pop"}`}
      >
        {label}
      </p>
    </div>
  );
}
