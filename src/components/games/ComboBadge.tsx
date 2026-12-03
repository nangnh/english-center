// Huy hiệu combo dạng lửa: hiện 🔥 kèm "x2"/"x3" (C-9, không chữ "Combo") khi hệ số > 1. Vùng status luôn có
// để trình đọc màn hình báo khi hệ số tăng; nảy nhẹ khi đổi (tắt khi giảm chuyển động).
import { comboLabelEn } from "@/lib/games/strings";

interface ComboBadgeProps {
  multiplier: number;
  reducedMotion?: boolean;
  className?: string;
}

export function ComboBadge({ multiplier, reducedMotion = true, className = "" }: ComboBadgeProps) {
  const active = multiplier > 1;
  return (
    <div role="status" className={`flex min-h-10 items-center ${className}`}>
      {active ? (
        <span
          key={multiplier}
          lang="en"
          className={`inline-flex items-center gap-1 rounded-full bg-[#e53e3e] px-3 py-1.5 text-base font-black text-white shadow-[0_3px_0_#9b2c2c] ${
            reducedMotion ? "" : "eg-game-pop"
          }`}
        >
          <span aria-hidden="true">🔥</span>
          {comboLabelEn(multiplier)}
        </span>
      ) : null}
    </div>
  );
}
