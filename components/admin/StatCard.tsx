"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils";

// Soft blush card with a leaf sprig in the bottom-right corner.
import cardArt from "@/app/assets/optimized/stat-card.jpg";

export interface StatCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  /** Quiet one-liner under the label, e.g. "This month". */
  hint?: string;
  trend?: number;
  tone?: "primary" | "emerald" | "amber" | "rose" | "sky" | "violet";
  index?: number;
}

// Every tone now lives on the blush → fuchsia ramp so stat rows read as one
// set; the names are kept so existing call sites keep compiling.
const TONE_STYLES: Record<NonNullable<StatCardProps["tone"]>, string> = {
  primary: "bg-wed-blush text-wed-fuchsia",
  emerald: "bg-wed-blush text-wed-fuchsia",
  amber: "bg-wed-blush text-wed-raspberry",
  rose: "bg-wed-blush text-wed-pink",
  sky: "bg-wed-blush text-wed-magenta",
  violet: "bg-wed-blush text-wed-mulberry",
};

export function StatCard({ label, value, icon: Icon, hint, trend, tone = "primary", index = 0 }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.04 }}
      className="relative flex items-center gap-4 overflow-hidden rounded-2xl border border-wed-petal/70 bg-white p-5 shadow-[0_12px_32px_-16px_rgb(107_33_77_/_0.18)] transition-shadow hover:shadow-[0_16px_40px_-16px_rgb(107_33_77_/_0.28)] dark:bg-admin-surface"
    >
      <Image
        src={cardArt}
        alt=""
        fill
        sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
        className="pointer-events-none object-cover object-right-bottom dark:hidden"
      />
      <span className={cn("relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl", TONE_STYLES[tone])}>
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <div className="relative min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="font-heading text-[26px] leading-none text-wed-mulberry dark:text-wed-rose">{value}</p>
          {trend !== undefined && (
            <span
              className={cn(
                "flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold",
                trend >= 0 ? "bg-wed-blush text-wed-fuchsia" : "bg-red-50 text-red-600",
              )}
            >
              {trend >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {Math.abs(trend)}%
            </span>
          )}
        </div>
        <p className="mt-1.5 truncate text-[13px] font-medium text-zinc-700 dark:text-zinc-200">{label}</p>
        {hint && <p className="truncate text-[11px] text-zinc-400">{hint}</p>}
      </div>
    </motion.div>
  );
}
