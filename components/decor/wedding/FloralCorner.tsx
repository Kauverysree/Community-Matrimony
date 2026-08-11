import { Flower2, Leaf } from "lucide-react";

import { cn } from "@/lib/utils";

const POSITION_CLASSES = {
  tl: "-left-6 -top-6 rotate-[-12deg]",
  tr: "-right-6 -top-6 rotate-[12deg] -scale-x-100",
  bl: "-left-6 -bottom-6 rotate-[12deg] -scale-y-100",
  br: "-right-6 -bottom-6 rotate-[-12deg] -scale-x-100 -scale-y-100",
} as const;

interface FloralCornerProps {
  position: keyof typeof POSITION_CLASSES;
  className?: string;
}

/** Decorative floral bouquet ornament for hero/card corners, invitation-style. */
export function FloralCorner({ position, className }: FloralCornerProps) {
  return (
    <div
      className={cn("pointer-events-none absolute h-28 w-28 sm:h-36 sm:w-36", POSITION_CLASSES[position], className)}
      aria-hidden="true"
    >
      <Leaf className="absolute left-4 top-8 h-12 w-12 text-wed-rose/40" strokeWidth={0.75} />
      <Flower2 className="absolute left-6 top-4 h-16 w-16 text-wed-peony/50" strokeWidth={0.75} />
      <Flower2 className="absolute left-0 top-10 h-10 w-10 text-wed-gold/50" strokeWidth={0.75} />
      <Flower2 className="absolute left-10 top-14 h-8 w-8 text-wed-flamingo/40" strokeWidth={0.75} />
    </div>
  );
}
