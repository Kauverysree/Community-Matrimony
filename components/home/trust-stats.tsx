import { BadgeCheck, Gift, Lock } from "lucide-react";

const STATS = [
  { icon: BadgeCheck, value: "100%", label: "Genuine Profiles" },
  { icon: Gift, value: "Free", label: "Registration" },
  { icon: Lock, value: "Advanced", label: "Privacy Controls" },
];

interface TrustStatsProps {
  /** "brand" is the default green-on-white look; "light" is for use on a dark/themed background. */
  tone?: "brand" | "light";
  /** Slimmer sizing for use in a tight strip (e.g. inside a no-scroll hero). */
  compact?: boolean;
}

export function TrustStats({ tone = "brand", compact = false }: TrustStatsProps) {
  const isLight = tone === "light";

  return (
    <div className={`flex flex-wrap justify-center ${compact ? "gap-x-6 gap-y-1" : "mt-6 gap-x-10 gap-y-4"}`}>
      {STATS.map(({ icon: Icon, value, label }) => (
        <div key={label} className={`flex items-center ${compact ? "gap-2" : "gap-3"}`}>
          <Icon
            className={`shrink-0 ${compact ? "h-5 w-5" : "h-8 w-8"} ${isLight ? "text-white" : "text-brand"}`}
            strokeWidth={1.5}
          />
          <div>
            <p className={`font-bold ${compact ? "text-sm" : "text-lg"} ${isLight ? "text-white" : "text-zinc-700"}`}>
              {value}
              {compact && <span className="ml-1 font-normal text-zinc-500">{label}</span>}
            </p>
            {!compact && <p className={`text-sm ${isLight ? "text-white/80" : "text-zinc-600"}`}>{label}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}
