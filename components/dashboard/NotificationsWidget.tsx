"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, BellRing, Camera, Eye, Heart, MessageCircle, Sparkles, Wallet } from "lucide-react";

import { listMyNotifications, type NotificationEntry } from "@/lib/api/notifications";
import { timeAgo } from "@/lib/api/discovery";
import { navigateToConversation } from "@/lib/notifications/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { SectionHeading } from "./SectionHeading";

const PREVIEW_COUNT = 5;

// Icon by the notification's purpose (extra.purpose / type as written by
// notifications-service and the services that call it).
function iconFor(n: NotificationEntry): typeof Bell {
  const purpose = (n.extra?.purpose ?? n.type ?? "").toLowerCase();
  if (purpose.includes("interest_accepted")) return BellRing;
  if (purpose.includes("interest")) return Heart;
  if (purpose.includes("chat") || purpose.includes("message")) return MessageCircle;
  if (purpose.includes("photo")) return Camera;
  if (purpose.includes("view") || purpose.includes("visit")) return Eye;
  if (purpose.includes("horoscope")) return Sparkles;
  if (purpose.includes("payment") || purpose.includes("subscription") || purpose.includes("membership")) return Wallet;
  return Bell;
}

function labelFor(n: NotificationEntry): string {
  const purpose = n.extra?.purpose ?? n.type ?? "";
  return purpose.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "Update";
}

export function NotificationsWidget() {
  const [notifications, setNotifications] = useState<NotificationEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listMyNotifications(PREVIEW_COUNT)
      .then((data) => {
        if (!cancelled) setNotifications(data);
      })
      .catch(() => {
        if (!cancelled) {
          setNotifications([]);
          setError("Notifications are unavailable right now.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section>
      <SectionHeading title="Notifications" />
      <Card className="border-wed-rose/30">
        <CardContent className="divide-y divide-wed-rose/15 p-0">
          {notifications === null ? (
            <div className="flex flex-col gap-3 p-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="h-8 w-8 animate-pulse rounded-full bg-wed-blush" />
                  <div className="h-3 flex-1 animate-pulse rounded bg-wed-blush" />
                </div>
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={Bell}
                title={error ? "Notifications unavailable" : "You're all caught up"}
                description={error ?? "Interests, messages and profile activity will show up here."}
              />
            </div>
          ) : (
            notifications.map((n) => {
              const Icon = iconFor(n);
              const conversationId = n.extra?.conversation_id;
              const content = (
                <>
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      !n.read_at ? "bg-wed-flamingo/15 text-wed-flamingo" : "bg-wed-blush text-wed-mulberry/70"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="flex-1">
                    <p className="text-sm text-wed-brown">{n.message}</p>
                    <p className="text-xs text-zinc-400">
                      {n.subject ?? labelFor(n)} • {timeAgo(n.created_at)}
                    </p>
                  </div>
                  {!n.read_at && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-wed-flamingo" />}
                </>
              );
              return conversationId ? (
                <button key={n.id} type="button" onClick={() => navigateToConversation(conversationId)} className="flex w-full items-start gap-3 p-4 text-left hover:bg-wed-blush/30">
                  {content}
                </button>
              ) : (
                <Link key={n.id} href="/dashboard/notifications" className="flex w-full items-start gap-3 p-4 text-left hover:bg-wed-blush/30">
                  {content}
                </Link>
              );
            })
          )}
          {notifications && notifications.length > 0 && (
            <div className="flex justify-center p-3">
              <Link href="/dashboard/notifications" className="text-xs font-medium text-wed-flamingo hover:underline">
                View all notifications
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
