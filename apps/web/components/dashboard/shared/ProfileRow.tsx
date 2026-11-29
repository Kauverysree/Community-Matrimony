import { BadgeCheck, Gem } from "lucide-react";

import type { MatchProfile } from "@/lib/demo/dashboard-mock";
import { Card } from "@/components/ui/card";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { ComingSoon } from "@/components/dashboard/ComingSoon";

export function ProfileRow({
  profile,
  meta,
  badge,
  actions = ["View Profile"],
}: {
  profile: MatchProfile;
  meta?: string;
  badge?: { label: string; variant?: BadgeProps["variant"] };
  actions?: string[];
}) {
  return (
    <Card className="flex flex-col gap-3 border-wed-rose/30 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-wed-blush to-wed-petal text-lg font-semibold text-wed-flamingo">
          {profile.name.charAt(0)}
          {profile.online && (
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
          )}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-base font-semibold text-wed-mulberry">{profile.name}</p>
            {profile.verified && <BadgeCheck className="h-4 w-4 shrink-0 text-wed-flamingo" />}
            {profile.premium && <Gem className="h-3.5 w-3.5 shrink-0 text-wed-gold" />}
          </div>
          <p className="truncate text-xs text-zinc-500">
            {profile.age} yrs • {profile.height} • {profile.profession} • {profile.location}
          </p>
          {meta && <p className="truncate text-xs text-wed-mulberry/70">{meta}</p>}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {badge && <Badge variant={badge.variant}>{badge.label}</Badge>}
        {actions.map((action) => (
          <ComingSoon
            key={action}
            triggerClassName="inline-flex items-center rounded-full border border-wed-rose/50 px-3 py-1.5 text-xs font-medium text-wed-mulberry hover:bg-wed-blush"
          >
            {action}
          </ComingSoon>
        ))}
      </div>
    </Card>
  );
}
