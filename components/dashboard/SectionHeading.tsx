import Link from "next/link";
import { ArrowRight } from "lucide-react";

/** Section title in the display serif, a quiet subtitle beside it and an
 *  optional outlined pill on the right (for example "View All"). */
export function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: { label: string; href: string };
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="font-heading text-[24px] font-semibold leading-tight text-member-ink sm:text-[26px]">{title}</h2>
        {subtitle && <p className="text-[13px] text-member-muted">{subtitle}</p>}
      </div>
      {action && (
        <Link href={action.href} className="member-pill-outline h-10 shrink-0 px-5 text-[13px] font-semibold">
          {action.label} <ArrowRight className="h-4 w-4 text-wed-fuchsia" strokeWidth={1.8} />
        </Link>
      )}
    </div>
  );
}
