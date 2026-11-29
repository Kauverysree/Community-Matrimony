import { UserPlus, Pencil, Trash2 } from "lucide-react";

import type { AuditLogEntry } from "@/lib/api/audit-logs";
import { cn, formatRelativeTime } from "@/lib/utils";

const ICONS: Record<string, typeof UserPlus> = {
  create: UserPlus,
  update: Pencil,
  delete: Trash2,
};

const TONES: Record<string, string> = {
  create: "bg-pink-50 text-pink-600 dark:bg-pink-500/10 dark:text-pink-400",
  update: "bg-pink-100 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300",
  delete: "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400",
};

const TITLES: Record<string, string> = {
  create: "Record Created",
  update: "Record Updated",
  delete: "Record Deleted",
};

function describe(entry: AuditLogEntry): string {
  const table = entry.target_table.replace(/_/g, " ");
  return `${entry.action === "create" ? "Created" : entry.action === "delete" ? "Deleted" : "Updated"} ${table} #${entry.target_id.slice(0, 8)}`;
}

export function ActivityFeed({ items }: { items: AuditLogEntry[] }) {
  if (items.length === 0) {
    return <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">No activity recorded yet.</p>;
  }

  return (
    <ul className="flex flex-col">
      {items.map((entry, i) => {
        const Icon = ICONS[entry.action] ?? Pencil;
        return (
          <li key={entry.id} className={cn("flex gap-3 py-3", i !== items.length - 1 && "border-b border-admin-border")}>
            <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", TONES[entry.action] ?? TONES.update)}>
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-zinc-800 dark:text-zinc-100">
                {TITLES[entry.action] ?? "Record Changed"}
              </p>
              <p className="mt-0.5 truncate text-sm text-zinc-500 dark:text-zinc-400">{describe(entry)}</p>
            </div>
            <span className="shrink-0 whitespace-nowrap text-xs text-zinc-400">{formatRelativeTime(entry.created_at)}</span>
          </li>
        );
      })}
    </ul>
  );
}
