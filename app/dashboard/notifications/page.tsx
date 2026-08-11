"use client";

import { Bell, Heart, MessageCircle, Shield, Sparkles } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MOCK_NOTIFICATIONS, type NotificationEntry, type NotificationType } from "@/lib/demo/dashboard-mock";

const CATEGORY_MAP: Record<string, NotificationType[]> = {
  matches: ["Horoscope Match"],
  interests: ["Interest Received", "Interest Accepted"],
  messages: ["System"],
  membership: ["Subscription Reminder"],
  activity: ["Profile Viewed", "Photo Request"],
};

function NotificationList({ items }: { items: NotificationEntry[] }) {
  if (items.length === 0) {
    return <EmptyState icon={Bell} title="You're all caught up" description="New notifications will appear here." />;
  }
  return (
    <div className="flex flex-col gap-2">
      {items.map((n) => (
        <Card key={n.id} className={`flex items-center justify-between border-wed-rose/30 p-4 ${n.unread ? "bg-wed-blush/40" : ""}`}>
          <div className="flex items-center gap-3">
            {n.unread && <span className="h-2 w-2 shrink-0 rounded-full bg-wed-flamingo" />}
            <div>
              <p className="text-sm font-medium text-wed-brown">{n.type}</p>
              <p className="text-xs text-zinc-500">{n.message}</p>
            </div>
          </div>
          <span className="shrink-0 text-xs text-zinc-400">{n.timeAgo}</span>
        </Card>
      ))}
    </div>
  );
}

export default function NotificationsPage() {
  const unread = MOCK_NOTIFICATIONS.filter((n) => n.unread);

  return (
    <>
      <ModuleHeader icon={Bell} title="Notifications" description="Stay on top of match updates, interests, messages, and membership alerts.">
        <Badge className="bg-white/10 text-wed-cream">{unread.length} unread</Badge>
      </ModuleHeader>

      <StatTileRow>
        <StatTile icon={Heart} label="Match Updates" value={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.matches.includes(n.type)).length} />
        <StatTile icon={Sparkles} label="Interest Alerts" value={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.interests.includes(n.type)).length} />
        <StatTile icon={MessageCircle} label="Message Alerts" value={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.messages.includes(n.type)).length} />
        <StatTile icon={Shield} label="Membership" value={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.membership.includes(n.type)).length} />
      </StatTileRow>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="matches">Match Updates</TabsTrigger>
          <TabsTrigger value="interests">Interest Notifications</TabsTrigger>
          <TabsTrigger value="messages">Message Alerts</TabsTrigger>
          <TabsTrigger value="membership">Membership</TabsTrigger>
          <TabsTrigger value="activity">Profile Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <NotificationList items={MOCK_NOTIFICATIONS} />
        </TabsContent>
        <TabsContent value="matches">
          <NotificationList items={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.matches.includes(n.type))} />
        </TabsContent>
        <TabsContent value="interests">
          <NotificationList items={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.interests.includes(n.type))} />
        </TabsContent>
        <TabsContent value="messages">
          <NotificationList items={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.messages.includes(n.type))} />
        </TabsContent>
        <TabsContent value="membership">
          <NotificationList items={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.membership.includes(n.type))} />
        </TabsContent>
        <TabsContent value="activity">
          <NotificationList items={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.activity.includes(n.type))} />
        </TabsContent>
      </Tabs>
    </>
  );
}
