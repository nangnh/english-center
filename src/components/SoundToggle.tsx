"use client";
import { useSettings } from "@/components/useSettings";

interface SoundToggleProps {
  /** Hiện nhãn chữ "Âm thanh" dưới nút (trang chủ). */
  showLabel?: boolean;
  className?: string;
  /**
   * Chế độ điều khiển: truyền vào khi trang đã có useSettings riêng
   * (vd màn làm bài) để hai nơi không lệch trạng thái.
   */
  soundOn?: boolean;
  onToggle?: () => void;
}

// Nút tròn bật/tắt âm thanh, lưu lựa chọn trên thiết bị (useSettings).
export function SoundToggle({
  showLabel = false,
  className = "",
  soundOn: controlledOn,
  onToggle,
}: SoundToggleProps) {
  const own = useSettings();
  const soundOn = controlledOn ?? own.soundOn;
  const toggle = onToggle ?? own.toggleSound;
  const label = soundOn ? "Tắt âm thanh" : "Bật âm thanh";
  return (
    <div className={`flex flex-col items-center gap-1 ${className}`}>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={soundOn}
        aria-label={label}
        title={label}
        className="eg-press flex h-12 w-12 items-center justify-center rounded-full border-2 border-garden-line bg-white text-xl shadow-press-soft hover:bg-garden-mint"
      >
        <span aria-hidden>{soundOn ? "🔊" : "🔇"}</span>
      </button>
      {showLabel && (
        <span aria-hidden className="whitespace-nowrap text-xs font-bold text-garden-soil">
          Âm thanh
        </span>
      )}
    </div>
  );
}
