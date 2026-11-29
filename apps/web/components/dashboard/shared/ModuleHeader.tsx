import type { LucideIcon } from "lucide-react";

/** Page header for every member page below the dashboard. */
export function ModuleHeader({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 pb-1 pt-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-wed-blush text-wed-fuchsia">
          <Icon className="h-[22px] w-[22px]" strokeWidth={1.6} />
        </span>
        <div>
          <h1 className="font-heading text-[28px] font-semibold leading-tight text-wed-mulberry sm:text-[32px]">{title}</h1>
          <p className="mt-1 max-w-2xl text-[14px] text-member-muted">{description}</p>
        </div>
      </div>
      {children && <div className="flex shrink-0 flex-wrap gap-2">{children}</div>}
    </div>
  );
}
