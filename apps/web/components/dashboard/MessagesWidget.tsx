"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MessageCircle } from "lucide-react";

import { listConversations, type ChatConversationListItem } from "@/lib/api/chat";
import { timeAgo } from "@/lib/api/discovery";
import { resolveProfilesByUserIds, type ProfileBrowseSearchResult } from "@/lib/api/profiles";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { SectionHeading } from "./SectionHeading";

const PREVIEW_COUNT = 4;

/**
 * Most recent conversations from chat-service, with the other party's name
 * resolved through auth-service (chat-service only knows user ids).
 */
export function MessagesWidget({ onUnreadCount }: { onUnreadCount?: (count: number) => void }) {
  const [conversations, setConversations] = useState<ChatConversationListItem[] | null>(null);
  const [names, setNames] = useState<Record<string, ProfileBrowseSearchResult>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listConversations()
      .then(async (list) => {
        if (cancelled) return;
        const sorted = [...list].sort(
          (a, b) => new Date(b.last_message?.created_at ?? b.updated_at).getTime() - new Date(a.last_message?.created_at ?? a.updated_at).getTime(),
        );
        setConversations(sorted);
        onUnreadCount?.(sorted.reduce((sum, c) => sum + c.unread_count, 0));
        const ids = Array.from(new Set(sorted.slice(0, PREVIEW_COUNT).map((c) => c.other_user_id)));
        if (ids.length === 0) return;
        try {
          const resolved = await resolveProfilesByUserIds(ids);
          if (cancelled) return;
          const map: Record<string, ProfileBrowseSearchResult> = {};
          for (const p of resolved) if (p.user_id) map[p.user_id] = p;
          setNames(map);
        } catch {
          // Names are best-effort; the widget still lists conversations.
        }
      })
      .catch(() => {
        if (!cancelled) {
          setConversations([]);
          setError("Messaging is unavailable right now.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [onUnreadCount]);

  return (
    <section>
      <SectionHeading title="Messages" subtitle="Recent conversations" />
      <Card className="border-wed-rose/30">
        <CardContent className="divide-y divide-wed-rose/15 p-0">
          {conversations === null ? (
            <div className="flex flex-col gap-3 p-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="h-9 w-9 animate-pulse rounded-full bg-wed-blush" />
                  <div className="flex-1">
                    <div className="h-3 w-1/3 animate-pulse rounded bg-wed-blush" />
                    <div className="mt-1.5 h-2.5 w-2/3 animate-pulse rounded bg-wed-blush/70" />
                  </div>
                </div>
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={MessageCircle}
                title={error ? "Messages unavailable" : "No conversations yet"}
                description={error ?? "Once an interest is accepted you can start chatting from their profile."}
              />
            </div>
          ) : (
            conversations.slice(0, PREVIEW_COUNT).map((conversation) => {
              const other = names[conversation.other_user_id];
              const displayName = other?.name ?? "Member";
              return (
                <Link
                  key={conversation.id}
                  href={`/dashboard/messages?conversation=${conversation.id}`}
                  className="flex items-center gap-3 p-4 hover:bg-wed-blush/30"
                >
                  <Avatar alt={displayName} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-wed-brown">{displayName}</p>
                    <p className="truncate text-xs text-zinc-500">
                      {conversation.last_message?.content ?? "No messages yet"}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-xs text-zinc-400">{timeAgo(conversation.last_message?.created_at ?? conversation.updated_at)}</span>
                    {conversation.unread_count > 0 && (
                      <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-wed-flamingo px-1 text-xs font-semibold text-white">
                        {conversation.unread_count}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })
          )}
          {conversations && conversations.length > 0 && (
            <div className="flex justify-center p-3">
              <Link href="/dashboard/messages" className="text-xs font-medium text-wed-flamingo hover:underline">
                Open all messages
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
