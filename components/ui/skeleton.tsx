import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-wed-blush [.admin-scope_&]:bg-admin-surface-2",
        className,
      )}
    />
  );
}
