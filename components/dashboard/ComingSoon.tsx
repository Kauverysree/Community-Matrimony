import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Shared "not wired up yet" affordance for dashboard actions with no backing
 * feature (matching, chat, real search, etc.). Mirrors the `<details>`-based
 * Help popover already used in SiteHeader, so nothing silently does nothing.
 */
export function ComingSoon({
  children,
  className,
  triggerClassName,
  panelClassName,
  align = "left",
}: {
  children: ReactNode;
  /** Overrides the wrapping <details> element's own box (default: shrink-to-fit inline-block). */
  className?: string;
  triggerClassName?: string;
  panelClassName?: string;
  align?: "left" | "right";
}) {
  return (
    <details className={cn("group relative inline-block", className)}>
      <summary className={cn("list-none cursor-pointer select-none [&::-webkit-details-marker]:hidden", triggerClassName)}>
        {children}
      </summary>
      <div
        className={cn(
          "absolute z-20 mt-2 w-44 rounded-lg border border-wed-rose/30 bg-white p-3 text-center text-xs text-wed-brown shadow-luxe",
          align === "right" ? "right-0" : "left-0",
          panelClassName,
        )}
      >
        Coming soon
      </div>
    </details>
  );
}
