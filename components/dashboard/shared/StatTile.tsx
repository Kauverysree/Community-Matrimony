import type { LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";

export function StatTile({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string | number }) {
  return (
    <Card className="flex items-center gap-3 border-wed-rose/30 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-wed-blush text-wed-flamingo">
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-lg font-semibold text-wed-mulberry">{value}</p>
        <p className="truncate text-xs text-zinc-500">{label}</p>
      </div>
    </Card>
  );
}

export function StatTileRow({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{children}</div>;
}
