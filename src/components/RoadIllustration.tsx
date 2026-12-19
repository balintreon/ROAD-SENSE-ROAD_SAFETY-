/** Decorative, hand-drawn SVG scene (never used as detection input). */
export default function RoadIllustration({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 560 420" className={className} role="img" aria-label="Illustration of a road with a vehicle-mounted sensor detecting a pothole">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F8F1E7" /><stop offset="1" stopColor="#EBDCC6" /></linearGradient>
        <linearGradient id="road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4A403C" /><stop offset="1" stopColor="#292321" /></linearGradient>
      </defs>
      <rect width="560" height="420" rx="28" fill="url(#sky)" />
      {/* city skyline */}
      <g fill="#D8C6AD">
        <rect x="40" y="120" width="46" height="110" rx="3" /><rect x="94" y="90" width="38" height="140" rx="3" />
        <rect x="140" y="140" width="56" height="90" rx="3" /><rect x="360" y="100" width="44" height="130" rx="3" />
        <rect x="412" y="70" width="40" height="160" rx="3" /><rect x="460" y="130" width="60" height="100" rx="3" />
      </g>
      <g fill="#F5EBDD" opacity=".8">
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={102} y={104 + i * 22} width="8" height="10" rx="1" />)}
        {[0, 1, 2, 3, 4, 5].map((i) => <rect key={'b' + i} x={422} y={86 + i * 22} width="8" height="10" rx="1" />)}
      </g>
      {/* road */}
      <path d="M0 250 H560 V420 H0Z" fill="url(#road)" />
      <path d="M0 250 H560" stroke="#A77B53" strokeWidth="4" />
      <g stroke="#F5EBDD" strokeWidth="5" strokeDasharray="34 26" opacity=".85"><path d="M0 330 H560" /></g>
      {/* pothole */}
      <ellipse cx="380" cy="372" rx="58" ry="14" fill="#1A1514" />
      <ellipse cx="380" cy="368" rx="50" ry="9" fill="#120E0D" />
      {/* vehicle */}
      <g transform="translate(120 268)">
        <rect x="0" y="22" width="170" height="44" rx="14" fill="#641F35" />
        <path d="M30 22 L58 0 H122 L150 22Z" fill="#7A2A43" />
        <path d="M64 6 H96 V22 H48Z M102 6 H118 L138 22 H102Z" fill="#F5EBDD" opacity=".85" />
        <circle cx="40" cy="70" r="18" fill="#292321" /><circle cx="40" cy="70" r="7" fill="#A77B53" />
        <circle cx="132" cy="70" r="18" fill="#292321" /><circle cx="132" cy="70" r="7" fill="#A77B53" />
        {/* sensor box */}
        <rect x="70" y="34" width="30" height="20" rx="4" fill="#F5EBDD" />
        <circle cx="85" cy="44" r="4" fill="#641F35" />
      </g>
      {/* signal waves */}
      <g fill="none" stroke="#A77B53" strokeWidth="3" strokeLinecap="round">
        <path d="M205 290 q8 -12 0 -24" opacity=".9" /><path d="M216 296 q14 -18 0 -36" opacity=".6" /><path d="M227 302 q20 -24 0 -48" opacity=".35" />
      </g>
      {/* data card */}
      <g transform="translate(330 40)">
        <rect width="190" height="120" rx="16" fill="#FBF7F1" stroke="#D8C6AD" />
        <text x="16" y="28" fontFamily="Inter" fontSize="11" fontWeight="700" fill="#7C5A3B" letterSpacing="1.5">ACCEL MAGNITUDE</text>
        <path d="M16 86 L40 84 L58 86 L70 62 L80 104 L92 48 L104 92 L118 84 L174 86" fill="none" stroke="#641F35" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M16 86 H174" stroke="#D8C6AD" strokeDasharray="3 4" />
        <text x="16" y="110" fontFamily="JetBrains Mono" fontSize="10" fill="#6B605B">sensor-based · no camera</text>
      </g>
    </svg>
  );
}
