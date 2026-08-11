import { Moon, Sparkle, Star, Sun } from "lucide-react";

/** Gold celestial accent (sun/moon/stars) for hero and login backdrops. */
export function CelestialMotif({ className }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className ?? ""}`} aria-hidden="true">
      <Sun className="absolute -left-4 -top-4 h-24 w-24 text-wed-gold/25" strokeWidth={0.75} />
      <Moon className="absolute -right-3 top-8 h-16 w-16 rotate-[20deg] text-wed-gold/25" strokeWidth={0.75} />
      <Star className="absolute left-[16%] top-[70%] h-6 w-6 text-wed-gold/30" strokeWidth={0.75} />
      <Sparkle className="absolute right-[14%] top-[36%] h-5 w-5 text-wed-flamingo/30" strokeWidth={0.75} />
      <Star className="absolute right-[24%] bottom-4 h-7 w-7 text-wed-gold/20" strokeWidth={0.75} />
    </div>
  );
}
