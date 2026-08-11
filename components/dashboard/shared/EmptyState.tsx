import type { LucideIcon } from "lucide-react";

export function EmptyState({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-wed-rose/40 bg-wed-blush/40 px-6 py-10 text-center">
      <Icon className="h-8 w-8 text-wed-rose" />
      <p className="text-sm font-medium text-wed-mulberry">{title}</p>
      <p className="max-w-sm text-xs text-zinc-500">{description}</p>
    </div>
  );
}
