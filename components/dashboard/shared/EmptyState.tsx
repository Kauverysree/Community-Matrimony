import Link from "next/link";
import type { LucideIcon } from "lucide-react";

/** Shown wherever a list has nothing in it yet. Never filled with sample rows. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: { label: string; href: string };
}) {
  return (
    <div className="member-card flex flex-col items-center gap-2 px-6 py-11 text-center">
      <span className="mb-1 flex h-14 w-14 items-center justify-center rounded-full bg-wed-blush text-wed-fuchsia">
        <Icon className="h-6 w-6" strokeWidth={1.6} />
      </span>
      <p className="font-heading text-[19px] text-wed-mulberry">{title}</p>
      <p className="max-w-sm text-[13px] leading-relaxed text-member-muted">{description}</p>
      {action && (
        <Link href={action.href} className="member-pill-outline mt-3 h-10 px-5 text-[13px] font-semibold">
          {action.label}
        </Link>
      )}
    </div>
  );
}
