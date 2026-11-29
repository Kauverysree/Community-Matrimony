import Link from "next/link";

import { cn } from "@/lib/utils";

/** Two interlocked hearts, drawn as outlines in the brand maroon. */
export function BrandMark({ className }: { className?: string }) {
  const heart = "M12 20.2C6.6 16 3.6 13 3.6 9.5 3.6 7 5.5 5.2 7.9 5.2c1.6 0 3.1.8 4.1 2.2 1-1.4 2.5-2.2 4.1-2.2 2.4 0 4.3 1.8 4.3 4.3 0 3.5-3 6.5-8.4 10.7Z";
  return (
    <svg viewBox="0 0 34 26" fill="none" aria-hidden="true" className={cn("h-8 w-auto text-wed-fuchsia", className)}>
      <path d={heart} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" transform="translate(-1 1)" />
      <path d={heart} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" transform="translate(11 1)" />
    </svg>
  );
}

export function BrandLogo({ className }: { className?: string }) {
  return (
    <Link href="/dashboard" className={cn("flex shrink-0 items-center gap-2.5", className)} aria-label="Community Matrimony home">
      <BrandMark />
      <span className="font-heading text-[15px] font-medium leading-[1.15] text-wed-mulberry">
        Community
        <br />
        Matrimony
      </span>
    </Link>
  );
}
