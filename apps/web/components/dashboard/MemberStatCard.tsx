"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ChevronRight, type LucideIcon } from "lucide-react";

/**
 * Dashboard stat tile: round soft-pink icon chip, big serif number, bold
 * label and a quiet hint. The whole tile links to the page behind the number.
 */
export function MemberStatCard({
  icon: Icon,
  value,
  label,
  hint,
  href,
  index = 0,
}: {
  icon: LucideIcon;
  value: string | number;
  label: string;
  hint?: string;
  href?: string;
  index?: number;
}) {
  const body = (
    <>
      <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-wed-blush text-wed-fuchsia">
        <Icon className="h-[22px] w-[22px]" strokeWidth={1.6} />
      </span>
      <div className="w-full min-w-0 flex-1 pr-3">
        <p className="font-heading text-[28px] leading-none text-member-ink">{value}</p>
        <p className="mt-2 truncate text-[14px] font-semibold text-member-ink">{label}</p>
        {hint && <p className="mt-0.5 truncate text-xs text-member-muted">{hint}</p>}
      </div>
      {href && <ChevronRight className="absolute right-4 top-4 h-4 w-4 text-member-muted transition-transform group-hover:translate-x-0.5" />}
    </>
  );
  const className =
    "member-card group relative flex h-full flex-col items-start gap-3 p-4 transition-shadow hover:shadow-[0_14px_34px_-18px_rgb(100_22_48_/_0.35)] sm:flex-row sm:items-center sm:gap-4 sm:p-5";

  return (
    <motion.div className="h-full" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.1 + index * 0.05 }}>
      {href ? (
        <Link href={href} className={className}>
          {body}
        </Link>
      ) : (
        <div className={className}>{body}</div>
      )}
    </motion.div>
  );
}

export function MemberStatRow({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{children}</div>;
}
