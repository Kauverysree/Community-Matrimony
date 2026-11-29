import type { LucideIcon } from "lucide-react";

/** Compact stat tile for inner pages; same language as the dashboard tiles. */
export function StatTile({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string | number }) {
  return (
    <div className="member-card flex items-center gap-3.5 p-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-wed-blush text-wed-fuchsia">
        <Icon className="h-5 w-5" strokeWidth={1.6} />
      </span>
      <div className="min-w-0">
        <p className="truncate font-heading text-[22px] leading-none text-member-ink">{value}</p>
        <p className="mt-1.5 truncate text-xs text-member-muted">{label}</p>
      </div>
    </div>
  );
}

export function StatTileRow({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{children}</div>;
}
