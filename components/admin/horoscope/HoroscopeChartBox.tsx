"use client";

export const ZODIAC_SIGNS = [
  "Aries",
  "Taurus",
  "Gemini",
  "Cancer",
  "Leo",
  "Virgo",
  "Libra",
  "Scorpio",
  "Sagittarius",
  "Capricorn",
  "Aquarius",
  "Pisces",
] as const;

export type ZodiacSign = (typeof ZODIAC_SIGNS)[number];

export type ChartData = Record<ZodiacSign, string>;

export function createEmptyChart(): ChartData {
  return ZODIAC_SIGNS.reduce((acc, sign) => {
    acc[sign] = "";
    return acc;
  }, {} as ChartData);
}

// Fixed South Indian style layout: signs occupy the outer ring of a 4x4
// grid in zodiac order, the inner 2x2 is left free for the chart title.
const GRID_CELLS: { sign: ZodiacSign; row: number; col: number }[] = [
  { sign: "Pisces", row: 1, col: 1 },
  { sign: "Aries", row: 1, col: 2 },
  { sign: "Taurus", row: 1, col: 3 },
  { sign: "Gemini", row: 1, col: 4 },
  { sign: "Aquarius", row: 2, col: 1 },
  { sign: "Cancer", row: 2, col: 4 },
  { sign: "Capricorn", row: 3, col: 1 },
  { sign: "Leo", row: 3, col: 4 },
  { sign: "Sagittarius", row: 4, col: 1 },
  { sign: "Scorpio", row: 4, col: 2 },
  { sign: "Libra", row: 4, col: 3 },
  { sign: "Virgo", row: 4, col: 4 },
];

interface HoroscopeChartBoxProps {
  title: string;
  value: ChartData;
  onChange?: (sign: ZodiacSign, planets: string) => void;
}

export function HoroscopeChartBox({ title, value, onChange }: HoroscopeChartBoxProps) {
  return (
    <div className="mx-auto w-full max-w-[260px] rounded-xl border border-[#c9a15e]/60 bg-[#fbf3df] p-2 font-serif shadow-sm">
      <div className="relative aspect-square w-full rounded-md border border-[#c9a15e]">
        <div className="grid h-full w-full grid-cols-4 grid-rows-4">
          {GRID_CELLS.map((cell) => {
            const isRightEdge = cell.col === 4;
            const isBottomEdge = cell.row === 4;
            return (
              <div
                key={cell.sign}
                style={{ gridColumn: cell.col, gridRow: cell.row }}
                className={[
                  "flex flex-col items-center justify-center gap-0.5 border-[#c9a15e]/50 p-0.5 text-center",
                  isRightEdge ? "" : "border-r",
                  isBottomEdge ? "" : "border-b",
                ].join(" ")}
              >
                <span className="text-[7px] font-semibold uppercase tracking-wide text-[#8a6a56]">
                  {cell.sign.slice(0, 3)}
                </span>
                <textarea
                  value={value[cell.sign]}
                  onChange={(e) => onChange?.(cell.sign, e.target.value)}
                  rows={2}
                  className="w-full flex-1 resize-none bg-transparent text-center text-[10px] font-semibold leading-tight text-[#5c4433] outline-none"
                />
              </div>
            );
          })}
        </div>

        <div className="absolute inset-[25%] flex items-center justify-center rounded-full">
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background: "repeating-conic-gradient(#c9a15e33 0deg 3deg, transparent 3deg 12deg)",
            }}
          />
          <div className="relative flex h-[68%] w-[68%] items-center justify-center rounded-full border border-[#c9a15e] bg-[#fbf3df]">
            <span className="font-serif text-[11px] font-bold tracking-wide text-[#5c4433]">{title}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
