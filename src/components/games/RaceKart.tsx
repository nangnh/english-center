// Xe đua của Bé Mầm: SVG nội tuyến tự vẽ, trang trí (aria-hidden), không ảnh ngoài.
export function RaceKart({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 48" className={className} aria-hidden="true" focusable="false">
      {/* Lá mầm trên đầu */}
      <path d="M30 9 C26 2 18 2 17 6 C22 8 26 9 30 12 Z" fill="#38a169" />
      <path d="M30 9 C34 2 42 2 43 6 C38 8 34 9 30 12 Z" fill="#2f855a" />
      {/* Đầu Bé Mầm */}
      <circle cx="30" cy="20" r="10" fill="#68d391" />
      <circle cx="26.5" cy="19" r="1.6" fill="#1a2e24" />
      <circle cx="33.5" cy="19" r="1.6" fill="#1a2e24" />
      <path d="M27 23 Q30 26 33 23" fill="none" stroke="#1a2e24" strokeWidth="1.5" strokeLinecap="round" />
      {/* Thân xe */}
      <path d="M6 30 Q8 24 18 24 L46 24 Q56 24 60 32 L60 36 L4 36 Z" fill="#e53e3e" />
      <rect x="40" y="26" width="10" height="4" rx="2" fill="#fff" opacity="0.7" />
      <rect x="2" y="27" width="6" height="3" rx="1.5" fill="#ecc94b" />
      {/* Bánh xe */}
      <circle cx="16" cy="38" r="7" fill="#1a2e24" />
      <circle cx="16" cy="38" r="2.5" fill="#cbd5e0" />
      <circle cx="48" cy="38" r="7" fill="#1a2e24" />
      <circle cx="48" cy="38" r="2.5" fill="#cbd5e0" />
    </svg>
  );
}
