import { cn } from "@/lib/utils";

export function Progress({
  value,
  className,
  indicatorClassName,
}: {
  value: number;
  className?: string;
  indicatorClassName?: string;
}) {
  return (
    <div
      className={cn(
        "h-2 w-full overflow-hidden rounded-full bg-wed-blush [.admin-scope_&]:bg-admin-surface-2",
        className,
      )}
    >
      <div
        className={cn(
          "h-full rounded-full bg-wed-flamingo transition-all [.admin-scope_&]:bg-admin-primary",
          indicatorClassName,
        )}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
