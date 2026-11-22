/** Custom hero art: two partners in two cities, playing the same game, connected by a heart. */
export function HeroIllustration() {
  return (
    <svg viewBox="0 0 560 440" className="h-auto w-full drop-shadow-[0_30px_60px_rgba(176,98,160,0.25)]" role="img" aria-label="Two partners in different cities playing the same game together">
      <defs>
        <linearGradient id="h-day" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd8c2" />
          <stop offset="1" stopColor="#ffc2d6" />
        </linearGradient>
        <linearGradient id="h-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4b3a8f" />
          <stop offset="1" stopColor="#9b6bc6" />
        </linearGradient>
        <linearGradient id="h-heart" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff7fae" />
          <stop offset="1" stopColor="#b98af5" />
        </linearGradient>
        <filter id="h-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#b0629f" floodOpacity="0.25" />
        </filter>
      </defs>
      {/* left window: sunny city */}
      <g filter="url(#h-soft)">
        <rect x="20" y="70" width="210" height="300" rx="34" fill="url(#h-day)" />
        <circle cx="70" cy="120" r="22" fill="#fff3c4" />
        <g fill="#f19a9a" opacity=".85">
          <rect x="35" y="250" width="34" height="120" rx="4" />
          <rect x="72" y="215" width="40" height="155" rx="4" />
          <rect x="115" y="265" width="30" height="105" rx="4" />
          <rect x="150" y="230" width="44" height="140" rx="4" />
          <rect x="196" y="270" width="24" height="100" rx="4" />
        </g>
        {/* person A with phone */}
        <circle cx="125" cy="182" r="24" fill="#8a5a44" />
        <path d="M101 178c2-20 46-22 48 2-6-8-16-12-24-12s-18 4-24 10z" fill="#3b2433" />
        <path d="M85 250c4-26 22-40 40-40s36 14 40 40v30H85z" fill="#ff8fb3" />
        <rect x="112" y="222" width="28" height="44" rx="6" fill="#2f2140" />
        <rect x="115" y="226" width="22" height="34" rx="4" fill="#ffe0ec" />
        <path d="M121 240c0-3 3-5 5-2 2-3 5-1 5 2 0 3-5 6-5 6s-5-3-5-6z" fill="#e0679e" />
      </g>
      {/* right window: night city */}
      <g filter="url(#h-soft)">
        <rect x="330" y="70" width="210" height="300" rx="34" fill="url(#h-night)" />
        <circle cx="490" cy="118" r="18" fill="#fffbe8" />
        <circle cx="498" cy="112" r="16" fill="#5a46a0" opacity=".45" />
        {[[360, 100], [400, 130], [440, 96], [470, 150], [380, 160]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2" fill="#fff" />
        ))}
        <g fill="#3a2a72">
          <rect x="342" y="255" width="40" height="115" rx="4" />
          <rect x="385" y="225" width="36" height="145" rx="4" />
          <rect x="424" y="262" width="44" height="108" rx="4" />
          <rect x="470" y="238" width="30" height="132" rx="4" />
          <rect x="503" y="272" width="28" height="98" rx="4" />
        </g>
        {[[350, 270], [395, 240], [400, 290], [436, 280], [478, 255], [510, 290], [360, 320], [440, 330]].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="8" height="10" fill="#ffd98a" />
        ))}
        {/* person B with phone */}
        <circle cx="435" cy="182" r="24" fill="#f1c7a8" />
        <path d="M409 186c-4-30 52-34 52-4 0 10-4 22-4 22l-4-20c-10 2-30 2-44 2z" fill="#6b3b2a" />
        <path d="M395 250c4-26 22-40 40-40s36 14 40 40v30h-80z" fill="#a78bfa" />
        <rect x="421" y="222" width="28" height="44" rx="6" fill="#2f2140" />
        <rect x="424" y="226" width="22" height="34" rx="4" fill="#efe7ff" />
        <path d="M430 240c0-3 3-5 5-2 2-3 5-1 5 2 0 3-5 6-5 6s-5-3-5-6z" fill="#e0679e" />
      </g>
      {/* connection */}
      <path d="M150 210 C 210 60, 350 60, 410 210" fill="none" stroke="url(#h-heart)" strokeWidth="4" strokeDasharray="2 12" strokeLinecap="round">
        <animate attributeName="stroke-dashoffset" from="0" to="-56" dur="2.4s" repeatCount="indefinite" />
      </path>
      <g transform="translate(280 92)">
        <circle r="38" fill="#fff" opacity=".9" />
        <path d="M0 -6c-8-14-30-8-24 10 4 12 24 24 24 24s20-12 24-24c6-18-16-24-24-10z" fill="url(#h-heart)">
          <animateTransform attributeName="transform" type="scale" values="1;1.12;1;1.08;1" dur="1.6s" repeatCount="indefinite" />
        </path>
      </g>
      {/* shared game card */}
      <g transform="translate(200 300)" filter="url(#h-soft)">
        <rect width="160" height="110" rx="22" fill="#fff" />
        {[0, 1, 2].map((r) =>
          [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={22 + c * 40} y={14 + r * 28} width="36" height="24" rx="6" fill={["#ffd1e1", "#e4d8ff", "#ffe3cf"][(r + c) % 3]} />),
        )}
        <text x="80" y="104" textAnchor="middle" fontSize="11" fontWeight="700" fill="#a0458a" fontFamily="system-ui">
          Love Puzzle · Co-op
        </text>
      </g>
      <text x="125" y="400" textAnchor="middle" fontSize="13" fontWeight="700" fill="#a0458a" fontFamily="system-ui">
        Colombo · 7:30 pm
      </text>
      <text x="435" y="400" textAnchor="middle" fontSize="13" fontWeight="700" fill="#6b4fa1" fontFamily="system-ui">
        London · 3:00 pm
      </text>
    </svg>
  );
}
