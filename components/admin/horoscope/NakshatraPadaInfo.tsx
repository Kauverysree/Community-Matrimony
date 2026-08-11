import { Clock3, HeartHandshake, Layers, Compass, Moon } from "lucide-react";

import { ZODIAC_SIGNS } from "@/components/admin/horoscope/HoroscopeChartBox";

const POINTS = [
  { icon: Layers, text: "Reveal the deeper layers of your personality." },
  { icon: Clock3, text: "Indicate the timing of events with precision." },
  { icon: HeartHandshake, text: "Influence relationships and emotional patterns." },
  { icon: Compass, text: "Guide your spiritual evolution and purpose." },
];

const ZODIAC_RING = ZODIAC_SIGNS.map((sign, i) => {
  const angle = (i / ZODIAC_SIGNS.length) * 2 * Math.PI - Math.PI / 2;
  return {
    sign: sign.slice(0, 3),
    left: 50 + 42 * Math.cos(angle),
    top: 50 + 42 * Math.sin(angle),
  };
});

export function NakshatraPadaInfo() {
  return (
    <div className="no-print rounded-3xl border border-[#e8d7bd] bg-[#fffaf1] p-6 shadow-md sm:p-8">
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-[1.3fr_1fr] sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c2707a]">✦ Vedic Wisdom ✦</p>
          <h2 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-bold text-[#5c4433] sm:text-3xl">
            The Power of Nakshatra Padas
          </h2>
          <p className="mt-1 text-xs font-semibold uppercase tracking-[0.15em] text-[#8a6a56]">
            The microscopic vibrations that shape our destiny
          </p>
          <p className="mt-4 text-sm leading-relaxed text-[#6b5647]">
            Every Nakshatra is divided into 4 Padas. Each Pada carries a unique energy, governed by a specific
            Navamsa sign. Together, they create the subtle blueprint of our thoughts, karma, relationships, and
            life experiences.
          </p>

          <div className="mt-5 rounded-2xl border border-[#e8d7bd] bg-[#fbf3df]/70 p-4">
            <p className="text-sm italic text-[#5c4433]">
              &ldquo;Understanding Nakshatra Padas is like reading the secret language of the stars.&rdquo;
            </p>
          </div>

          <p className="mt-6 text-xs font-bold uppercase tracking-[0.15em] text-[#c2707a]">
            Why Nakshatra Padas Matter
          </p>
          <ul className="mt-3 flex flex-col gap-3">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#c9a15e]/15 text-[#c9a15e]">
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                </span>
                <span className="text-sm text-[#6b5647]">{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[240px]">
          <div
            className="absolute inset-0 rounded-full"
            style={{ background: "repeating-conic-gradient(#c9a15e22 0deg 3deg, transparent 3deg 12deg)" }}
          />
          <div className="absolute inset-[10%] rounded-full border border-[#e8d7bd]" />
          {ZODIAC_RING.map((point) => (
            <span
              key={point.sign}
              className="absolute text-[9px] font-semibold uppercase tracking-wide text-[#8a6a56]"
              style={{ left: `${point.left}%`, top: `${point.top}%`, transform: "translate(-50%, -50%)" }}
            >
              {point.sign}
            </span>
          ))}
          <div className="absolute inset-[30%] flex items-center justify-center rounded-full border border-[#c9a15e] bg-[#fbf3df] shadow-sm">
            <Moon className="h-7 w-7 text-[#c2707a]" strokeWidth={1.25} />
          </div>
        </div>
      </div>

      <p className="mt-8 text-center font-[family-name:var(--font-script)] text-lg text-[#c2707a]">
        The stars don&apos;t control you. They only reflect what your soul already carries.
      </p>
    </div>
  );
}
