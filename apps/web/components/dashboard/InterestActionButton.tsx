"use client";

import Link from "next/link";
import { Check, Heart, HeartHandshake, MessageCircle } from "lucide-react";

import type { MatchItem } from "@/lib/api/discovery";
import { interestActionFor } from "@/lib/interests/actions";
import { cn } from "@/lib/utils";

const BASE = "mt-1.5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors";

/** The interest button under a search-result card (see interestActionFor). */
export function InterestActionButton({ match, onSend }: { match: MatchItem; onSend: (match: MatchItem) => void }) {
  const action = interestActionFor(match.interest_status, match.interest_direction);

  if (action.kind === "send") {
    return (
      <button type="button" onClick={() => onSend(match)} className={cn(BASE, "btn-brand-gradient")}>
        <Heart className="h-3.5 w-3.5" /> {action.label}
      </button>
    );
  }
  if (action.kind === "sent") {
    return (
      <button type="button" disabled className={cn(BASE, "cursor-default border border-wed-rose/40 bg-wed-blush/50 text-wed-mulberry")}>
        <Check className="h-3.5 w-3.5" /> {action.label}
      </button>
    );
  }
  if (action.kind === "respond") {
    return (
      <Link href={`/dashboard/profile/${match.id}`} className={cn(BASE, "border border-wed-flamingo text-wed-flamingo hover:bg-wed-blush")}>
        <HeartHandshake className="h-3.5 w-3.5" /> {action.label}
      </Link>
    );
  }
  return (
    <Link
      href={match.user_id ? `/dashboard/messages?with=${match.user_id}` : "/dashboard/messages"}
      className={cn(BASE, "bg-emerald-50 text-emerald-700 hover:bg-emerald-100")}
      title="Connected - send a message"
    >
      <MessageCircle className="h-3.5 w-3.5" /> {action.label} · Message
    </Link>
  );
}
