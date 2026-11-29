import type { LucideIcon } from "lucide-react";
import { MoreVertical } from "lucide-react";

import { cn } from "@/lib/utils";

/** Legend chip: coloured dot + label, as in the dashboard design's card headers. */
export function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

/**
 * Card shell used by every chart on the admin dashboard: icon tile + title +
 * subtitle on the left, optional legend + kebab on the right, body below.
 */
export function ChartCard({
  icon: Icon,
  title,
  subtitle,
  legend,
  className,
  children,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  legend?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-2xl border border-wed-petal/70 bg-white p-5 shadow-[0_12px_32px_-16px_rgb(107_33_77_/_0.18)] dark:bg-admin-surface",
        className,
      )}
    >
      <header className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-wed-blush text-wed-fuchsia">
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold leading-tight text-zinc-800 dark:text-zinc-100">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[11px] text-zinc-400">{subtitle}</p>}
        </div>
        {legend && <div className="hidden items-center gap-4 sm:flex">{legend}</div>}
        <button
          type="button"
          aria-label="More options"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-wed-blush/60 hover:text-wed-fuchsia"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      </header>
      <div className="mt-4 flex-1">{children}</div>
    </section>
  );
}

/** Centered "nothing yet" message layered over an empty chart. */
export function ChartEmptyState({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-wed-blush text-wed-fuchsia">
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <p className="text-[13px] font-semibold text-zinc-700 dark:text-zinc-200">{title}</p>
      <p className="text-[11px] text-zinc-400">{description}</p>
    </div>
  );
}
