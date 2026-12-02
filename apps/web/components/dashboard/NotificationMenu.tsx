"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Loader2 } from "lucide-react";

import { timeAgo } from "@/lib/api/discovery";
import { listMyNotifications, markNotificationRead, type NotificationEntry } from "@/lib/api/notifications";
import { navigateToConversation } from "@/lib/notifications/navigation";
import { cn } from "@/lib/utils";

type Tab = "all" | "interactions";

const TABS: { key: Tab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "interactions", label: "Interactions" },
];

/** Interests and chat messages are the member-to-member events. */
function isInteraction(n: NotificationEntry): boolean {
  return n.type.startsWith("interest_") || n.type === "chat_message";
}

function actionFor(n: NotificationEntry): { label: string; run: (push: (url: string) => void) => void } | null {
  if (n.type === "chat_message") {
    const conversationId = n.extra?.conversation_id;
    return {
      label: "View message",
      run: (push) => (conversationId ? navigateToConversation(conversationId) : push("/dashboard/messages")),
    };
  }
  if (n.type.startsWith("interest_")) {
    return { label: "View interests", run: (push) => push("/dashboard/interests") };
  }
  return null;
}

/**
 * Bell in the top bar with its drop-down: the member's latest notifications
 * from notifications-service, filterable to member interactions. Opening a
 * row marks it read. "See all" goes to the full notifications page.
 */
export function NotificationMenu({ unread, onRead, active }: { unread: number; onRead: () => void; active: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const [items, setItems] = useState<NotificationEntry[] | null>(null);
  const [error, setError] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    listMyNotifications(20)
      .then((list) => {
        if (!cancelled) {
          setItems(list);
          setError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    function onDocClick(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      cancelled = true;
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function openEntry(n: NotificationEntry) {
    setOpen(false);
    if (!n.read_at) {
      try {
        await markNotificationRead(n.id);
        onRead();
      } catch {
        // Marking read is best-effort; navigation still happens.
      }
    }
    actionFor(n)?.run((url) => router.push(url));
  }

  const visible = (items ?? []).filter((n) => tab === "all" || isInteraction(n));

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          "flex h-10 items-center gap-1.5 rounded-lg px-2 text-[14px] transition-colors hover:text-wed-fuchsia",
          active || open ? "font-semibold text-wed-fuchsia" : "text-member-ink",
        )}
      >
        <span className="relative">
          <Bell className="h-[19px] w-[19px]" strokeWidth={1.6} />
          {unread > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-wed-fuchsia px-1 text-[9.5px] font-semibold text-white ring-2 ring-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </span>
        <span className="hidden xl:inline">Notification</span>
      </button>

      {open && (
        <div role="dialog" aria-label="Notifications" className="member-card absolute right-0 top-12 z-50 w-[min(92vw,400px)] overflow-hidden p-0 sm:-right-24">
          <p className="px-5 pb-3 pt-4 text-[15px] font-semibold text-member-ink">Notifications</p>
          <div className="flex gap-2 bg-wed-blush/60 px-5 py-3">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "h-9 min-w-[96px] rounded-md border px-3 text-[13px] transition-colors",
                  tab === t.key ? "border-wed-fuchsia bg-wed-fuchsia font-semibold text-white" : "border-member-line bg-white text-member-ink hover:border-wed-rose",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="max-h-[420px] overflow-y-auto">
            {error ? (
              <p className="px-5 py-8 text-center text-[13px] text-member-muted">Could not load notifications.</p>
            ) : items === null ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-wed-rose" />
              </div>
            ) : visible.length === 0 ? (
              <p className="px-5 py-8 text-center text-[13px] text-member-muted">You&apos;re all caught up.</p>
            ) : (
              visible.map((n) => {
                const action = actionFor(n);
                return (
                  <div key={n.id} className={cn("flex gap-3 border-b border-member-line px-5 py-4 last:border-b-0", !n.read_at && "bg-wed-blush/40")}>
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-wed-blush text-wed-fuchsia">
                      <Bell className="h-[18px] w-[18px]" strokeWidth={1.6} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-[13.5px] leading-snug text-member-ink">
                          {n.subject && <span className="font-semibold">{n.subject} </span>}
                          {n.message}
                        </p>
                        <span className="shrink-0 text-[11.5px] text-member-muted">{timeAgo(n.created_at)}</span>
                      </div>
                      {action && (
                        <button
                          type="button"
                          onClick={() => openEntry(n)}
                          className="mt-2 h-8 rounded-full border border-wed-fuchsia px-4 text-[13px] text-wed-fuchsia transition-colors hover:bg-wed-blush"
                        >
                          {action.label}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <Link
            href="/dashboard/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-member-line py-3 text-center text-[13px] font-semibold text-wed-fuchsia hover:bg-wed-blush/50"
          >
            See all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
