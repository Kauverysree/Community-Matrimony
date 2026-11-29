"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Heart, MessageCircle, Shield, Sparkles } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  getUnreadNotificationCount,
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationEntry,
} from "@/lib/api/notifications";
import { navigateToConversation } from "@/lib/notifications/navigation";
import { MOCK_NOTIFICATIONS, type NotificationType } from "@/lib/demo/dashboard-mock";

// "chat_message" (chat-service) and "interest_*" (auth-service: received /
// accepted / declined) are real event sources feeding notifications-service.
// The other categories (matches, membership, profile activity) have no
// producer in the backend yet, so those tabs still show the pre-existing
// demo fixtures rather than a dishonest "0 notifications" for a feature
// that was never built - real vs mock is split along exactly that line.
const CATEGORY_MAP: Record<string, NotificationType[]> = {
  matches: ["Horoscope Match"],
  membership: ["Subscription Reminder"],
  activity: ["Profile Viewed", "Photo Request"],
};

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function RealNotificationList({
  items,
  onOpen,
}: {
  items: NotificationEntry[];
  onOpen: (n: NotificationEntry) => void;
}) {
  if (items.length === 0) {
    return <EmptyState icon={Bell} title="You're all caught up" description="New notifications will appear here." />;
  }
  return (
    <div className="flex flex-col gap-2">
      {items.map((n) => (
        <button
          key={n.id}
          onClick={() => onOpen(n)}
          className={`flex w-full items-center justify-between rounded-lg border border-wed-rose/30 bg-white p-4 text-left transition-colors hover:bg-wed-blush/40 ${!n.read_at ? "bg-wed-blush/40" : ""}`}
        >
          <div className="flex items-center gap-3">
            {!n.read_at && <span className="h-2 w-2 shrink-0 rounded-full bg-wed-flamingo" />}
            <div>
              <p className="text-sm font-medium text-wed-brown">{n.subject ?? "Notification"}</p>
              <p className="text-xs text-zinc-500">{n.message}</p>
            </div>
          </div>
          <span className="shrink-0 text-xs text-zinc-400">{timeAgo(n.created_at)}</span>
        </button>
      ))}
    </div>
  );
}

function MockNotificationList({ items }: { items: (typeof MOCK_NOTIFICATIONS)[number][] }) {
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
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationEntry[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [list, count] = await Promise.all([listMyNotifications(), getUnreadNotificationCount()]);
      setNotifications(list);
      setUnreadCount(count);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function handleOpen(n: NotificationEntry) {
    if (!n.read_at) {
      // Optimistic - the list re-fetches anyway on next visit, this just
      // avoids a flash of "still unread" while the request is in flight.
      setNotifications((prev) => prev.map((item) => (item.id === n.id ? { ...item, read_at: new Date().toISOString() } : item)));
      setUnreadCount((count) => Math.max(0, count - 1));
      markNotificationRead(n.id).catch(() => {
        // Best-effort - worst case it shows unread again on next refresh.
      });
    }
    const conversationId = n.extra?.conversation_id;
    if (conversationId) navigateToConversation(conversationId);
    else if (n.extra?.url?.startsWith("/")) router.push(n.extra.url);
  }

  async function handleMarkAllRead() {
    setNotifications((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: new Date().toISOString() })));
    setUnreadCount(0);
    await markAllNotificationsRead().catch(() => {
      // Best-effort - a failed bulk mark-read just leaves items unread.
    });
  }

  const messageNotifications = notifications.filter((n) => n.type === "chat_message" || n.type === "push");
  const interestNotifications = notifications.filter((n) => n.type.startsWith("interest_"));

  return (
    <>
      <ModuleHeader icon={Bell} title="Notifications" description="Stay on top of match updates, interests, messages, and membership alerts.">
        <div className="flex items-center gap-2">
          <Badge className="bg-white/10 text-wed-cream">{unreadCount} unread</Badge>
          {unreadCount > 0 && (
            <button type="button" onClick={handleMarkAllRead} className="text-xs text-wed-cream underline underline-offset-2">
              Mark all read
            </button>
          )}
        </div>
      </ModuleHeader>

      <StatTileRow>
        <StatTile icon={Heart} label="Match Updates" value={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.matches.includes(n.type)).length} />
        <StatTile icon={Sparkles} label="Interest Alerts" value={interestNotifications.length} />
        <StatTile icon={MessageCircle} label="Message Alerts" value={messageNotifications.length} />
        <StatTile icon={Shield} label="Membership" value={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.membership.includes(n.type)).length} />
      </StatTileRow>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="messages">Message Alerts</TabsTrigger>
          <TabsTrigger value="matches">Match Updates</TabsTrigger>
          <TabsTrigger value="interests">Interest Notifications</TabsTrigger>
          <TabsTrigger value="membership">Membership</TabsTrigger>
          <TabsTrigger value="activity">Profile Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          {!loaded ? (
            <Card className="border-wed-rose/30 p-8 text-center text-sm text-zinc-500">Loading…</Card>
          ) : (
            <RealNotificationList items={notifications} onOpen={handleOpen} />
          )}
        </TabsContent>
        <TabsContent value="messages">
          <RealNotificationList items={messageNotifications} onOpen={handleOpen} />
        </TabsContent>
        <TabsContent value="matches">
          <MockNotificationList items={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.matches.includes(n.type))} />
        </TabsContent>
        <TabsContent value="interests">
          <RealNotificationList items={interestNotifications} onOpen={handleOpen} />
        </TabsContent>
        <TabsContent value="membership">
          <MockNotificationList items={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.membership.includes(n.type))} />
        </TabsContent>
        <TabsContent value="activity">
          <MockNotificationList items={MOCK_NOTIFICATIONS.filter((n) => CATEGORY_MAP.activity.includes(n.type))} />
        </TabsContent>
      </Tabs>
    </>
  );
}
