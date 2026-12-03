// Đường đua uốn lượn nối 4 trạm: SVG nội tuyến, trang trí (aria-hidden).
// viewBox co giãn theo khung (preserveAspectRatio="none"), nét giữ độ dày (non-scaling-stroke).
export function GameRoad({ className = "" }: { className?: string }) {
  const d = "M50 0 C 90 40, 90 85, 50 125 S 10 210, 50 250 S 90 335, 50 375 L 50 400";
  return (
    <svg
      viewBox="0 0 100 400"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path d={d} fill="none" stroke="#d4eadb" strokeWidth="44" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path d={d} fill="none" stroke="#bfe3cc" strokeWidth="36" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path
        d={d}
        fill="none"
        stroke="#ffffff"
        strokeWidth="4"
        strokeDasharray="10 12"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
