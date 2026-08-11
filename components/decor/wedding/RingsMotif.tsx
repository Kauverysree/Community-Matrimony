import { cn } from "@/lib/utils";

/** Simple overlapping wedding-ring outline accent. */
export function RingsMotif({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 40"
      className={cn("h-8 w-14 text-wed-gold", className)}
      fill="none"
      aria-hidden="true"
    >
      <circle cx="24" cy="20" r="15" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="40" cy="20" r="15" stroke="currentColor" strokeWidth="2.5" className="text-wed-flamingo" />
    </svg>
  );
}
