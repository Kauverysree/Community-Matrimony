import {
  Bell,
  BellRing,
  Camera,
  Eye,
  Heart,
  Sparkles,
  Wallet,
} from "lucide-react";

import { MOCK_NOTIFICATIONS, type NotificationType } from "@/lib/demo/dashboard-mock";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "./SectionHeading";

const ICONS: Record<NotificationType, typeof Bell> = {
  "Interest Received": Heart,
  "Interest Accepted": BellRing,
  "Profile Viewed": Eye,
  "Photo Request": Camera,
  "Horoscope Match": Sparkles,
  "Subscription Reminder": Wallet,
  System: Bell,
};

export function NotificationsWidget() {
  return (
    <section>
      <SectionHeading title="Notifications" />
      <Card className="border-wed-rose/30">
        <CardContent className="divide-y divide-wed-rose/15 p-0">
          {MOCK_NOTIFICATIONS.map((notification) => {
            const Icon = ICONS[notification.type];
            return (
              <div key={notification.id} className="flex items-start gap-3 p-4">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    notification.unread ? "bg-wed-flamingo/15 text-wed-flamingo" : "bg-wed-blush text-wed-mulberry/70"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="flex-1">
                  <p className="text-sm text-wed-brown">{notification.message}</p>
                  <p className="text-xs text-zinc-400">
                    {notification.type} • {notification.timeAgo}
                  </p>
                </div>
                {notification.unread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-wed-flamingo" />}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </section>
  );
}
