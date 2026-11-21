// Linh vật "Bé Mầm": mầm cây tròn đội nón làm vườn, SVG tự vẽ, trang trí.
export function Mascot({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="60" cy="108" rx="30" ry="6" fill="#1a2e24" opacity="0.1" />
      {/* Lá mầm */}
      <path d="M60 30 C52 14 36 14 34 22 C44 26 52 28 60 34 Z" fill="#38a169" />
      <path d="M60 30 C68 14 84 14 86 22 C76 26 68 28 60 34 Z" fill="#2f855a" />
      <rect x="57.5" y="26" width="5" height="12" rx="2.5" fill="#2f855a" />
      {/* Thân tròn */}
      <circle cx="60" cy="70" r="34" fill="#68d391" />
      <circle cx="60" cy="70" r="34" fill="url(#eg-body-shade)" />
      {/* Nón */}
      <ellipse cx="60" cy="44" rx="38" ry="8" fill="#ecc94b" />
      <path d="M38 44 C40 28 80 28 82 44 Z" fill="#f6d860" />
      <rect x="39" y="38" width="42" height="5" rx="2.5" fill="#dd6b20" />
      {/* Mặt */}
      <circle cx="48" cy="70" r="5" fill="#1a2e24" />
      <circle cx="72" cy="70" r="5" fill="#1a2e24" />
      <circle cx="46.5" cy="68.5" r="1.6" fill="#fff" />
      <circle cx="70.5" cy="68.5" r="1.6" fill="#fff" />
      <circle cx="40" cy="80" r="5" fill="#f687b3" opacity="0.6" />
      <circle cx="80" cy="80" r="5" fill="#f687b3" opacity="0.6" />
      <path
        d="M52 80 Q60 88 68 80"
        fill="none"
        stroke="#1a2e24"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <defs>
        <radialGradient id="eg-body-shade" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}
