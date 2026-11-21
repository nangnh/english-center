"use client";

interface TimerProps {
  seconds: number; // số giây còn lại; Infinity = không giới hạn
}

const PILL =
  "inline-flex h-10 items-center gap-1 rounded-full border-2 px-3 text-base font-black tabular-nums sm:h-12";

export function Timer({ seconds }: TimerProps) {
  if (!Number.isFinite(seconds)) {
    return (
      <span className={`${PILL} border-garden-line bg-white text-garden-ink`}>
        ⏱️ Không giới hạn
      </span>
    );
  }
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  const low = seconds <= 60;
  return (
    <span
      className={`${PILL} ${
        low
          ? "border-garden-sun bg-garden-cream text-garden-ink"
          : "border-garden-line bg-white text-garden-ink"
      }`}
      aria-label={`Còn lại ${m} phút ${s} giây`}
    >
      <span aria-hidden>⏱️</span> {String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
    </span>
  );
}
