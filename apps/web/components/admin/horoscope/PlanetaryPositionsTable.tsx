"use client";

export const GRAHAS = [
  "Sun",
  "Moon",
  "Mars",
  "Mercury",
  "Jupiter",
  "Venus",
  "Saturn",
  "Rahu",
  "Ketu",
  "Ascendant",
] as const;

export type Graha = (typeof GRAHAS)[number];

export interface PlanetPosition {
  sign: string;
  degree: string;
  nakshatra: string;
  pada: string;
  retrograde: boolean;
}

export type PlanetPositions = Record<Graha, PlanetPosition>;

export function createEmptyPositions(): PlanetPositions {
  return GRAHAS.reduce((acc, graha) => {
    acc[graha] = { sign: "", degree: "", nakshatra: "", pada: "", retrograde: false };
    return acc;
  }, {} as PlanetPositions);
}

interface PlanetaryPositionsTableProps {
  value: PlanetPositions;
  onChange: (graha: Graha, field: keyof PlanetPosition, value: string | boolean) => void;
}

export function PlanetaryPositionsTable({ value, onChange }: PlanetaryPositionsTableProps) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-[#f0c9ce]">
      <table className="w-full min-w-[560px] border-collapse font-[family-name:var(--font-display)] text-sm print:text-xs">
        <thead>
          <tr className="bg-[#fdf2f4] text-[#a8767d]">
            <th className="border-b border-[#f0c9ce] px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">
              Graha
            </th>
            <th className="border-b border-[#f0c9ce] px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">
              Rasi (Sign)
            </th>
            <th className="border-b border-[#f0c9ce] px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">
              Degree
            </th>
            <th className="border-b border-[#f0c9ce] px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">
              Nakshatra
            </th>
            <th className="border-b border-[#f0c9ce] px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">
              Pada
            </th>
            <th className="border-b border-[#f0c9ce] px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide">
              Retrograde
            </th>
          </tr>
        </thead>
        <tbody>
          {GRAHAS.map((graha) => (
            <tr key={graha} className="border-b border-[#f0c9ce] last:border-0">
              <td className="px-3 py-1.5 font-semibold text-[#6b2f38]">{graha}</td>
              <td className="px-1 py-1">
                <input
                  value={value[graha].sign}
                  onChange={(e) => onChange(graha, "sign", e.target.value)}
                  placeholder="e.g. Simha"
                  className="w-full bg-transparent px-2 py-1 text-[#6b2f38] outline-none placeholder:text-[#a85862]/50"
                />
              </td>
              <td className="px-1 py-1">
                <input
                  value={value[graha].degree}
                  onChange={(e) => onChange(graha, "degree", e.target.value)}
                  placeholder="12°34'"
                  className="w-full bg-transparent px-2 py-1 text-[#6b2f38] outline-none placeholder:text-[#a85862]/50"
                />
              </td>
              <td className="px-1 py-1">
                <input
                  value={value[graha].nakshatra}
                  onChange={(e) => onChange(graha, "nakshatra", e.target.value)}
                  placeholder="e.g. Rohini"
                  className="w-full bg-transparent px-2 py-1 text-[#6b2f38] outline-none placeholder:text-[#a85862]/50"
                />
              </td>
              <td className="px-1 py-1">
                <input
                  value={value[graha].pada}
                  onChange={(e) => onChange(graha, "pada", e.target.value)}
                  placeholder="1-4"
                  className="w-14 bg-transparent px-2 py-1 text-[#6b2f38] outline-none placeholder:text-[#a85862]/50"
                />
              </td>
              <td className="px-1 py-1 text-center">
                <input
                  type="checkbox"
                  checked={value[graha].retrograde}
                  onChange={(e) => onChange(graha, "retrograde", e.target.checked)}
                  className="h-4 w-4 accent-[#c2707a]"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
