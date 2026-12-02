"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { BadgeCheck, Check, Eye, Inbox, Loader2, Lock, MessageCircle, Send, Star, Undo2, X } from "lucide-react";

import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { extractApiErrorMessage } from "@/lib/api/client";
import { timeAgo } from "@/lib/api/discovery";
import { cn } from "@/lib/utils";
import { listMyInterests, respondToInterest, withdrawInterest, type Interest, type MyInterest } from "@/lib/api/profiles";

type Box = "received" | "sent";
type StatusFilter = "all" | "pending" | "accepted" | "declined";
const BOXES: Box[] = ["received", "sent"];
const STATUSES: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "accepted", label: "Accepted/Replied" },
  { key: "declined", label: "Declined" },
];

const STATUS_BADGE: Record<MyInterest["status"], { label: string; variant: "warning" | "success" | "danger" | "secondary" }> = {
  pending: { label: "Pending", variant: "warning" },
  accepted: { label: "Accepted", variant: "success" },
  declined: { label: "Declined", variant: "danger" },
  withdrawn: { label: "Withdrawn", variant: "secondary" },
};

const HEADINGS: Record<Box, Record<StatusFilter, { title: string; description: string; empty: string }>> = {
  received: {
    all: { title: "All interests received", description: "Every interest members have sent you", empty: "No one has sent you an interest yet - keep your profile updated!" },
    pending: { title: "Pending interests", description: "Interests awaiting your response", empty: "No interests are waiting for your response." },
    accepted: { title: "Accepted interests", description: "Interests you have accepted", empty: "Interests you accept will appear here." },
    declined: { title: "Declined interests", description: "Interests you have declined", empty: "Interests you decline will appear here." },
  },
  sent: {
    all: { title: "All interests sent", description: "Every interest you have sent", empty: "You haven't sent any interests yet. Find someone in Matches and send one." },
    pending: { title: "Pending interests", description: "Interests awaiting the member's response", empty: "None of your sent interests are waiting for a reply." },
    accepted: { title: "Accepted interests", description: "Members who accepted your interest", empty: "Accepted interests will appear here." },
    declined: { title: "Declined interests", description: "Members who declined your interest", empty: "Declined interests will appear here." },
  },
};

/** Old links used ?tab=received|sent|pending|accepted|declined. */
function parseLocation(params: URLSearchParams): { box: Box; status: StatusFilter } {
  const box = params.get("box") as Box | null;
  const status = params.get("status") as StatusFilter | null;
  const tab = params.get("tab");
  const resolvedBox: Box = box && BOXES.includes(box) ? box : tab === "sent" ? "sent" : "received";
  const resolvedStatus: StatusFilter =
    status && STATUSES.some((s) => s.key === status)
      ? status
      : tab === "pending" || tab === "accepted" || tab === "declined"
        ? tab
        : "all";
  return { box: resolvedBox, status: resolvedStatus };
}

function filterInterests(items: MyInterest[], box: Box, status: StatusFilter): MyInterest[] {
  return items.filter((i) => i.direction === box && (status === "all" || i.status === status));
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
  const searchParams = useSearchParams();
  const { box, status } = parseLocation(searchParams);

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
  const heading = HEADINGS[box][status];
  const visible = filterInterests(all, box, status);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <aside className="member-card px-6 py-5 lg:sticky lg:top-[92px]">
        {BOXES.map((b) => (
          <div key={b} className="border-b border-member-line pb-3 pt-3 first:pt-0 last:border-b-0 last:pb-0">
            <h2 className={cn("pb-1 text-[15px] text-member-ink", b === box && "font-semibold")}>{b === "received" ? "Interests Received" : "Interests Sent"}</h2>
            <ul className="flex flex-wrap gap-x-4 lg:flex-col lg:gap-0 lg:pl-4">
              {STATUSES.map((s) => {
                const active = b === box && s.key === status;
                const n = items ? filterInterests(all, b, s.key).length : null;
                return (
                  <li key={s.key}>
                    <Link
                      href={`/dashboard/interests?box=${b}&status=${s.key}`}
                      scroll={false}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center justify-between gap-2 py-2 text-[13.5px] transition-colors hover:text-wed-fuchsia",
                        active ? "font-semibold text-wed-fuchsia" : "text-member-ink",
                      )}
                    >
                      {s.label}
                      {n !== null && n > 0 && <span className="rounded-full bg-wed-blush px-2 text-[11px] font-semibold text-wed-mulberry">{n}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </aside>

      <section className="flex min-w-0 flex-col gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-member-ink">{heading.title}</h1>
          <p className="text-[14px] text-member-ink/80">{heading.description}</p>
        </div>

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
        ) : visible.length === 0 ? (
          <EmptyState icon={Star} title="Nothing here yet" description={heading.empty} />
        ) : (
          <div className="flex flex-col gap-3">
            {visible.map((entry) => (
              <InterestRow key={entry.id} entry={entry} busy={busy} onAct={act} />
            ))}
          </div>
        )}
      </section>
    </div>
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
