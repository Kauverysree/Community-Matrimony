import { Sun, Moon, Star, Sparkle } from "lucide-react";

export function CelestialBackdrop() {
  return (
    <div className="no-print pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-gradient-to-b from-[#faf1e2] via-[#fdf6ec] to-[#faf1e2]" />

      <div
        className="absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            "radial-gradient(circle, #c9a15e33 1px, transparent 1.5px)",
          backgroundSize: "26px 26px",
        }}
      />

      <Sun className="absolute -left-6 -top-6 h-32 w-32 text-[#c9a15e]/20" strokeWidth={0.75} />
      <Moon className="absolute -right-4 top-10 h-24 w-24 rotate-[20deg] text-[#c2707a]/20" strokeWidth={0.75} />
      <Star className="absolute left-[18%] top-[65%] h-8 w-8 text-[#c2707a]/25" strokeWidth={0.75} />
      <Sparkle className="absolute right-[12%] top-[40%] h-6 w-6 text-[#c9a15e]/30" strokeWidth={0.75} />
      <Star className="absolute right-[22%] bottom-6 h-10 w-10 text-[#c9a15e]/20" strokeWidth={0.75} />
    </div>
  );
}
