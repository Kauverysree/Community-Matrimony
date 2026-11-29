"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { BadgeCheck, Check, Clock, Eye, Inbox, Loader2, Lock, MessageCircle, Send, Star, ThumbsDown, ThumbsUp, Undo2, X } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { extractApiErrorMessage } from "@/lib/api/client";
import { timeAgo } from "@/lib/api/discovery";
import { listMyInterests, respondToInterest, withdrawInterest, type Interest, type MyInterest } from "@/lib/api/profiles";

type TabKey = "received" | "sent" | "accepted" | "declined" | "pending";
const TABS: TabKey[] = ["received", "sent", "accepted", "declined", "pending"];

const STATUS_BADGE: Record<MyInterest["status"], { label: string; variant: "warning" | "success" | "danger" | "secondary" }> = {
  pending: { label: "Pending", variant: "warning" },
  accepted: { label: "Accepted", variant: "success" },
  declined: { label: "Declined", variant: "danger" },
  withdrawn: { label: "Withdrawn", variant: "secondary" },
};

const EMPTY: Record<TabKey, string> = {
  received: "No one has sent you an interest yet - keep your profile updated!",
  sent: "You haven't sent any interests yet. Find someone in Search and send one.",
  accepted: "Accepted interests will appear here.",
  declined: "Declined interests will appear here.",
  pending: "No pending interests right now.",
};

function filterInterests(items: MyInterest[], tab: TabKey): MyInterest[] {
  switch (tab) {
    case "received":
      return items.filter((i) => i.direction === "received");
    case "sent":
      return items.filter((i) => i.direction === "sent");
    default:
      return items.filter((i) => i.status === tab);
  }
}

export default function InterestsPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex justify-center py-20">
          <Loader2 className="h-5 w-5 animate-spin text-wed-rose" />
        </div>
      }
    >
      <InterestsPageInner />
    </React.Suspense>
  );
}

function InterestsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") as TabKey | null;
  const tab: TabKey = tabParam && TABS.includes(tabParam) ? tabParam : "received";

  const [items, setItems] = React.useState<MyInterest[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    listMyInterests()
      .then((data) => {
        if (!cancelled) {
          setItems(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(extractApiErrorMessage(err, "Could not load your interests"));
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const act = async (entry: MyInterest, action: "accept" | "decline" | "withdraw") => {
    setBusy(`${entry.id}:${action}`);
    try {
      const updated: Interest =
        action === "withdraw" ? await withdrawInterest(entry.id) : await respondToInterest(entry.id, action === "accept");
      // Accepting also unlocks the other member's photo/user id, so refetch
      // that one case; otherwise patch the row in place.
      if (action === "accept") setReloadToken((n) => n + 1);
      setItems((prev) => prev && prev.map((i) => (i.id === entry.id ? { ...i, ...updated } : i)));
      const name = entry.other?.name ?? "this member";
      toast.success(action === "accept" ? `You're now connected with ${name}` : action === "decline" ? "Interest declined" : "Interest withdrawn");
    } catch (err) {
      toast.error(extractApiErrorMessage(err, "Something went wrong"));
      setReloadToken((n) => n + 1);
    } finally {
      setBusy(null);
    }
  };

  const all = items ?? [];
  const count = (t: TabKey) => filterInterests(all, t).length;

  return (
    <>
      <ModuleHeader icon={Star} title="Interests" description="Track interests you've sent and received, and respond in one place." />

      <StatTileRow>
        <StatTile icon={Inbox} label="Received" value={items ? count("received") : "-"} />
        <StatTile icon={Clock} label="Pending" value={items ? count("pending") : "-"} />
        <StatTile icon={ThumbsUp} label="Accepted" value={items ? count("accepted") : "-"} />
        <StatTile icon={ThumbsDown} label="Declined" value={items ? count("declined") : "-"} />
      </StatTileRow>

      <Tabs value={tab} onValueChange={(t) => router.replace(`/dashboard/interests?tab=${t}`, { scroll: false })}>
        <TabsList>
          {TABS.map((t) => (
            <TabsTrigger key={t} value={t}>
              <span className="capitalize">{t}</span>
              {items && <span className="ml-1.5 rounded-full bg-wed-blush px-1.5 text-[10px] font-semibold text-wed-mulberry">{count(t)}</span>}
            </TabsTrigger>
          ))}
        </TabsList>

        {TABS.map((t) => (
          <TabsContent key={t} value={t}>
            {error ? (
              <Card className="border-wed-rose/30">
                <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
                  <p className="text-sm text-rose-700">{error}</p>
                  <Button variant="outline" onClick={() => setReloadToken((n) => n + 1)}>
                    Retry
                  </Button>
                </CardContent>
              </Card>
            ) : !items ? (
              <div className="flex flex-col gap-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-28 animate-pulse rounded-2xl bg-wed-blush/60" />
                ))}
              </div>
            ) : filterInterests(items, t).length === 0 ? (
              <EmptyState icon={Star} title="Nothing here yet" description={EMPTY[t]} />
            ) : (
              <div className="flex flex-col gap-3">
                {filterInterests(items, t).map((entry) => (
                  <InterestRow key={entry.id} entry={entry} busy={busy} onAct={act} />
                ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}

function InterestRow({
  entry,
  busy,
  onAct,
}: {
  entry: MyInterest;
  busy: string | null;
  onAct: (entry: MyInterest, action: "accept" | "decline" | "withdraw") => void;
}) {
  const other = entry.other;
  const badge = STATUS_BADGE[entry.status];
  const pending = entry.status === "pending";
  const isBusy = (a: string) => busy === `${entry.id}:${a}`;
  const meta = other ? [other.age ? `${other.age} yrs` : null, other.height, other.location].filter(Boolean).join(" · ") : null;

  return (
    <Card className="border-wed-rose/30">
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 gap-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-wed-blush text-xl font-medium text-wed-mulberry/50">
            {other?.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={other.photo_url} alt={other.name} className="h-full w-full object-cover" />
            ) : other?.photo_locked ? (
              <Lock className="h-5 w-5" />
            ) : (
              (other?.name ?? "?").charAt(0)
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex items-center gap-1 truncate text-sm font-semibold text-zinc-900">
                {other?.name ?? "Member no longer listed"}
                {other?.is_selfie_verified && <BadgeCheck className="h-3.5 w-3.5 text-wed-flamingo" />}
              </p>
              <Badge variant={badge.variant}>{badge.label}</Badge>
            </div>
            <p className="truncate text-xs text-zinc-500">{[other?.profile_code, meta].filter(Boolean).join(" · ")}</p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-zinc-400">
              {entry.direction === "received" ? <Inbox className="h-3 w-3" /> : <Send className="h-3 w-3" />}
              {entry.direction === "received" ? "Received" : "Sent"} {timeAgo(entry.created_at)}
              {entry.responded_at && entry.status !== "pending" && ` · ${badge.label.toLowerCase()} ${timeAgo(entry.responded_at)}`}
            </p>
            {entry.message && (
              <blockquote className="mt-2 whitespace-pre-line break-words rounded-xl bg-wed-blush/40 px-3 py-2 text-xs italic text-zinc-700">
                “{entry.message}”
              </blockquote>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 sm:w-44 sm:flex-col">
          {pending && entry.direction === "received" && (
            <>
              <Button size="sm" onClick={() => onAct(entry, "accept")} disabled={busy !== null} className="flex-1 sm:w-full sm:flex-none">
                {isBusy("accept") ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Accept
              </Button>
              <Button size="sm" variant="outline" onClick={() => onAct(entry, "decline")} disabled={busy !== null} className="flex-1 sm:w-full sm:flex-none">
                {isBusy("decline") ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />} Decline
              </Button>
            </>
          )}
          {pending && entry.direction === "sent" && (
            <Button size="sm" variant="outline" onClick={() => onAct(entry, "withdraw")} disabled={busy !== null} className="flex-1 sm:w-full sm:flex-none">
              {isBusy("withdraw") ? <Loader2 className="h-4 w-4 animate-spin" /> : <Undo2 className="h-4 w-4" />} Withdraw
            </Button>
          )}
          {entry.status === "accepted" && other?.user_id && (
            <Link
              href={`/dashboard/messages?with=${other.user_id}`}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-50 sm:flex-none px-4 text-sm font-medium text-emerald-700 hover:bg-emerald-100 sm:w-full"
            >
              <MessageCircle className="h-4 w-4" /> Message
            </Link>
          )}
          {other && (
            <Link
              href={`/dashboard/profile/${other.id}`}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-wed-petal sm:flex-none px-4 text-sm font-medium text-wed-mulberry hover:bg-wed-blush/60 sm:w-full"
            >
              <Eye className="h-4 w-4" /> View Profile
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
