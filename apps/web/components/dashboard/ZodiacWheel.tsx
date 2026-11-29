/**
 * Decorative zodiac wheel for the dashboard Horoscope section: twelve rasi
 * signs around an Om medallion, with a lotus at the lower left. Pure SVG, so
 * it stays sharp at any size and follows the member palette. It carries no
 * data and is hidden from screen readers.
 *
 * The ring of signs turns slowly and the sparkles twinkle (see the
 * zodiac-* rules in app/globals.css). The Om and the lotus stay still. The
 * motion is switched off for people who ask their system for reduced motion.
 */

// U+FE0E asks the browser for the text glyph instead of the colour emoji.
const SIGNS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"].map((sign) => `${sign}︎`);

const CENTER = 190;
const RIM = 160;
const OUTER = 148;
const INNER = 88;
const GLYPH_RADIUS = 118;

function point(radius: number, degrees: number): { x: number; y: number } {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return {
    x: Math.round((CENTER + radius * Math.cos(radians)) * 100) / 100,
    y: Math.round((CENTER + radius * Math.sin(radians)) * 100) / 100,
  };
}

const PETAL = "M0 0 C -19 -22 -16 -56 0 -76 C 16 -56 19 -22 0 0 Z";
const LEAF = "M0 0 C -12 -18 -10 -44 0 -60 C 10 -44 12 -18 0 0 Z";
const BACK_PETALS = [-104, -72, -40, -8, 24];
const FRONT_PETALS = [-118, -88, -56, -24, 8, 40];

const SPARKLES: Array<[number, number, number]> = [
  [86, 40, 1.8],
  [318, 30, 1.5],
  [356, 96, 2],
  [366, 250, 1.4],
  [330, 338, 1.9],
  [280, 366, 1.3],
  [60, 86, 1.2],
  [344, 170, 1.1],
];

export function ZodiacWheel({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 380 380" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="zw-face" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#fffdfb" />
          <stop offset="68%" stopColor="#fdf2ee" />
          <stop offset="100%" stopColor="#f8dfda" />
        </radialGradient>
        <radialGradient id="zw-core" cx="50%" cy="40%" r="62%">
          <stop offset="0%" stopColor="#fde6df" />
          <stop offset="100%" stopColor="#f4bdb7" />
        </radialGradient>
        <radialGradient id="zw-glow" cx="50%" cy="50%" r="50%">
          <stop offset="60%" stopColor="#f6c9c3" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#f6c9c3" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="zw-petal" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#f0a8a8" />
          <stop offset="100%" stopColor="#fde8e4" />
        </linearGradient>
        <linearGradient id="zw-leaf" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#eeb7b0" />
          <stop offset="100%" stopColor="#f9dcd6" />
        </linearGradient>
        <filter id="zw-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#641630" floodOpacity="0.13" />
        </filter>
      </defs>

      {/* hanging bead string on the left */}
      <g stroke="#d9b98f" strokeWidth="1" fill="#fffdfb" opacity="0.85">
        <path d="M20 6 V214" fill="none" />
        <circle cx="20" cy="6" r="2.6" />
        <ellipse cx="20" cy="92" rx="5.5" ry="9" />
        <circle cx="20" cy="112" r="3.2" />
      </g>

      {/* twinkling sparkles */}
      <g fill="#d9b98f">
        {SPARKLES.map(([cx, cy, r], index) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} className="zodiac-twinkle" style={{ animationDelay: `${(index * 0.7).toFixed(1)}s` }} />
        ))}
      </g>

      {/* fixed base of the wheel */}
      <g filter="url(#zw-shadow)">
        <circle cx={CENTER} cy={CENTER} r={RIM} fill="#fffdfb" stroke="#dfc19a" strokeWidth="1.6" />
      </g>
      <circle cx={CENTER} cy={CENTER} r={RIM - 5} fill="none" stroke="#ecd9bf" strokeWidth="0.8" />
      <circle cx={CENTER} cy={CENTER} r={OUTER} fill="url(#zw-face)" stroke="#dfc19a" strokeWidth="1.1" />

      {/* the ring of signs: this is the part that turns */}
      <g className="zodiac-spin" style={{ transformOrigin: `${CENTER}px ${CENTER}px` }}>
        <g stroke="#dfc19a" strokeWidth="1" fill="none">
          {SIGNS.map((_, index) => {
            const from = point(INNER, index * 30 + 15);
            const to = point(OUTER, index * 30 + 15);
            return <line key={index} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />;
          })}
          {Array.from({ length: 12 }, (_, index) => {
            const from = point(OUTER + 2, index * 30);
            const to = point(index % 3 === 0 ? RIM + 7 : RIM - 2, index * 30);
            return <line key={`tick-${index}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} strokeWidth={index % 3 === 0 ? 1.6 : 1} />;
          })}
        </g>
        <g fill="#b88a4f" fontSize="29" textAnchor="middle" dominantBaseline="central" fontFamily="'Segoe UI Symbol', 'Noto Sans Symbols 2', 'Noto Sans Symbols', 'Apple Symbols', 'DejaVu Sans', sans-serif">
          {SIGNS.map((sign, index) => {
            const at = point(GLYPH_RADIUS, index * 30);
            return (
              <text key={sign} x={at.x} y={at.y}>
                {sign}
              </text>
            );
          })}
        </g>
      </g>

      {/* fixed hub: inner rings and the Om medallion */}
      <g stroke="#dfc19a" strokeWidth="1" fill="none">
        <circle cx={CENTER} cy={CENTER} r={INNER} fill="#fffaf7" />
        <circle cx={CENTER} cy={CENTER} r={INNER - 8} strokeDasharray="1.5 5.5" className="zodiac-spin-reverse" style={{ transformOrigin: `${CENTER}px ${CENTER}px` }} />
        <circle cx={CENTER} cy={CENTER} r={INNER - 17} opacity="0.6" />
      </g>
      <circle cx={CENTER} cy={CENTER} r="72" fill="url(#zw-glow)" className="zodiac-glow" />
      <circle cx={CENTER} cy={CENTER} r="56" fill="url(#zw-core)" />
      <circle cx={CENTER} cy={CENTER} r="56" fill="none" stroke="#fffdfb" strokeWidth="2" opacity="0.85" />
      <text
        x={CENTER}
        y={CENTER + 2}
        fill="#c0894f"
        fontSize="62"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="'Nirmala UI', 'Noto Sans Devanagari', 'Kohinoor Devanagari', 'Devanagari Sangam MN', Mangal, serif"
      >
        ॐ
      </text>

      {/* lotus with leaves, in front of the wheel's lower left */}
      <g transform="translate(64 330)" strokeWidth="0.8">
        <g stroke="#e3a59f" strokeOpacity="0.6" fill="url(#zw-leaf)" opacity="0.85">
          <path d={LEAF} transform="rotate(-128) scale(1.15)" />
          <path d={LEAF} transform="rotate(-24) translate(0 -30) scale(0.95)" />
          <path d={LEAF} transform="rotate(70) scale(1.05)" />
        </g>
        <g stroke="#e59ea2" strokeOpacity="0.7">
          {BACK_PETALS.map((angle) => (
            <path key={`back-${angle}`} d={PETAL} transform={`rotate(${angle}) scale(1.08)`} fill="url(#zw-petal)" opacity="0.8" />
          ))}
          {FRONT_PETALS.map((angle) => (
            <path key={`front-${angle}`} d={PETAL} transform={`rotate(${angle}) scale(0.78)`} fill="url(#zw-petal)" />
          ))}
        </g>
      </g>
    </svg>
  );
}
