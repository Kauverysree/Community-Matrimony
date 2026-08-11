import { UserPlus, CreditCard, CheckCircle2, ShieldAlert, Crown } from "lucide-react";

import { RECENT_ACTIVITIES, type ActivityItem } from "@/lib/admin/dummy-data";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const ICONS: Record<ActivityItem["type"], typeof UserPlus> = {
  registration: UserPlus,
  payment: CreditCard,
  approval: CheckCircle2,
  verification: ShieldAlert,
  premium: Crown,
};

const TONES: Record<ActivityItem["type"], string> = {
  registration: "bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400",
  payment: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
  approval: "bg-admin-gold/15 text-admin-gold",
  verification: "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400",
  premium: "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400",
};

export function ActivityFeed() {
  return (
    <ul className="flex flex-col">
      {RECENT_ACTIVITIES.map((activity, i) => {
        const Icon = ICONS[activity.type];
        return (
          <li key={activity.id} className={cn("flex gap-3 py-3", i !== RECENT_ACTIVITIES.length - 1 && "border-b border-admin-border")}>
            <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", TONES[activity.type])}>
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Avatar src={activity.avatar} alt={activity.title} size={20} />
                <p className="truncate text-sm font-medium text-zinc-800 dark:text-zinc-100">{activity.title}</p>
              </div>
              <p className="mt-0.5 truncate text-sm text-zinc-500 dark:text-zinc-400">{activity.description}</p>
            </div>
            <span className="shrink-0 whitespace-nowrap text-xs text-zinc-400">{activity.time}</span>
          </li>
        );
      })}
    </ul>
  );
}
