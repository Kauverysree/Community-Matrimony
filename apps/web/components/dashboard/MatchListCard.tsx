"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, Check, Eye, Heart, HeartHandshake, Lock, MessageCircle } from "lucide-react";

import { timeAgo, type MatchItem } from "@/lib/api/discovery";
import { interestActionFor } from "@/lib/interests/actions";
import { mediaSrcSet, mediaVariant } from "@/lib/media/url";
import { cn } from "@/lib/utils";
import { SendInterestDialog } from "./SendInterestDialog";

const PILL = "inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-5 text-[14px] font-semibold transition-colors";

function Dot() {
  return <span aria-hidden="true" className="mx-1.5 inline-block h-1 w-1 rounded-full bg-member-muted/50 align-middle" />;
}

/**
 * One row of a match list: photo on the left, then badges, name, profile id
 * with online / last-seen state, the key facts separated by dots, and the
 * interest action. Below `sm` the photo stacks above the details.
 */
export function MatchListCard({ match }: { match: MatchItem }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [justSent, setJustSent] = useState(false);
  const action = justSent ? ({ kind: "sent", label: "Interest Sent" } as const) : interestActionFor(match.interest_status, match.interest_direction);

  const facts = [
    match.age ? `${match.age} yrs` : null,
    match.height,
    match.caste || match.community,
    match.highest_qualification,
    match.occupation,
    match.annual_income,
    match.location,
  ].filter((v): v is string => Boolean(v));

  return (
    <article className="member-card flex flex-col gap-4 p-4 sm:flex-row sm:gap-6 sm:p-5">
      <Link href={`/dashboard/profile/${match.id}`} className="relative block aspect-[4/3] w-full shrink-0 sm:aspect-square overflow-hidden rounded-xl bg-wed-blush sm:w-[240px]">
        {match.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={mediaVariant(match.photo_url, "md")}
            srcSet={mediaSrcSet(match.photo_url)}
            sizes="(max-width: 640px) 90vw, 240px"
            alt={match.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-[center_22%]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 font-heading text-5xl text-wed-mulberry/35">
            {match.photo_locked ? <Lock className="h-7 w-7" strokeWidth={1.6} /> : match.name.charAt(0)}
            {match.photo_locked && <span className="font-sans text-[12px]">Photo protected</span>}
          </div>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          {match.is_selfie_verified && (
            <span className="inline-flex items-center gap-1 rounded-md bg-wed-blush px-2 py-1 text-[13px] font-semibold text-wed-fuchsia">
              <BadgeCheck className="h-4 w-4" /> Verified
            </span>
          )}
          {match.compatibility > 0 && (
            <span className="inline-flex items-center rounded-md border border-wed-rose/60 px-2 py-1 text-[12.5px] text-wed-mulberry">{match.compatibility}% match</span>
          )}
        </div>

        <Link href={`/dashboard/profile/${match.id}`} className="mt-2 text-[22px] font-semibold text-member-ink hover:text-wed-fuchsia">
          {match.name}
        </Link>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13.5px] text-member-muted">
          <span>{match.profile_code}</span>
          <span className="text-member-line">|</span>
          {match.is_online ? (
            <span className="inline-flex items-center gap-1 text-[12.5px] text-member-ink">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Online
            </span>
          ) : match.last_active_at ? (
            <span className="text-[12.5px]">Last seen {timeAgo(match.last_active_at)}</span>
          ) : (
            <span className="text-[12.5px]">Joined {timeAgo(match.created_at)}</span>
          )}
        </p>

        {facts.length > 0 && (
          <p className="mt-3 text-[14.5px] leading-7 text-member-ink">
            {facts.map((fact, i) => (
              <span key={`${fact}-${i}`}>
                {i > 0 && <Dot />}
                {fact}
              </span>
            ))}
          </p>
        )}

        <div className="mt-auto flex flex-wrap gap-3 border-t border-member-line pt-4 sm:mt-6">
          <Link href={`/dashboard/profile/${match.id}`} className={cn(PILL, "border border-member-line font-medium text-member-ink hover:border-wed-rose hover:text-wed-fuchsia")}>
            <Eye className="h-4 w-4" /> View Profile
          </Link>
          {action.kind === "send" && (
            <button type="button" onClick={() => setDialogOpen(true)} className={cn(PILL, "bg-wed-fuchsia text-white hover:brightness-110")}>
              <Heart className="h-4 w-4" /> Send Interest
            </button>
          )}
          {action.kind === "sent" && (
            <span className={cn(PILL, "cursor-default border border-wed-rose/50 bg-wed-blush/50 text-wed-mulberry")}>
              <Check className="h-4 w-4" /> Interest Sent
            </span>
          )}
          {action.kind === "respond" && (
            <Link href={`/dashboard/profile/${match.id}`} className={cn(PILL, "border border-wed-fuchsia text-wed-fuchsia hover:bg-wed-blush")}>
              <HeartHandshake className="h-4 w-4" /> Respond
            </Link>
          )}
          {action.kind === "connected" && (
            <Link
              href={match.user_id ? `/dashboard/messages?with=${match.user_id}` : "/dashboard/messages"}
              className={cn(PILL, "bg-emerald-50 text-emerald-700 hover:bg-emerald-100")}
            >
              <MessageCircle className="h-4 w-4" /> Message
            </Link>
          )}
        </div>
      </div>

      <SendInterestDialog recipient={{ id: match.id, name: match.name }} open={dialogOpen} onOpenChange={setDialogOpen} onSent={() => setJustSent(true)} />
    </article>
  );
}

export function MatchListCardSkeleton() {
  return (
    <div className="member-card flex animate-pulse flex-col gap-4 p-4 sm:flex-row sm:gap-6 sm:p-5">
      <div className="aspect-[4/3] w-full rounded-xl bg-wed-blush sm:aspect-square sm:w-[240px]" />
      <div className="flex flex-1 flex-col gap-3 pt-2">
        <div className="h-5 w-24 rounded bg-wed-blush" />
        <div className="h-6 w-1/2 rounded bg-wed-blush" />
        <div className="h-3 w-1/3 rounded bg-wed-blush/70" />
        <div className="h-3 w-4/5 rounded bg-wed-blush/70" />
      </div>
    </div>
  );
}
