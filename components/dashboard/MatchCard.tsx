"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { BadgeCheck, GraduationCap, Heart, Lock, MapPin } from "lucide-react";

import type { MatchItem } from "@/lib/api/discovery";
import { interestActionFor } from "@/lib/interests/actions";
import { mediaSrcSet, mediaVariant } from "@/lib/media/url";
import { cn } from "@/lib/utils";
import { SendInterestDialog } from "./SendInterestDialog";

const HEART_TITLE = {
  send: "Send interest",
  sent: "Interest sent",
  respond: "Sent you an interest - open the profile to respond",
  connected: "Connected",
} as const;

const HEART_BUTTON =
  "absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-wed-fuchsia shadow-[0_2px_8px_rgb(100_22_48_/_0.18)] transition-transform hover:scale-105";

const HEART_COMPACT = "right-1.5 top-1.5 h-7 w-7 [&>svg]:h-[14px] [&>svg]:w-[14px]";

/**
 * Profile card: photo on top with a round heart button, then name and age,
 * occupation, location and education.
 *
 * The heart sends an interest (it opens the same dialog as the search page).
 * Pass `action` to render your own control under the card instead; the heart
 * is then left out so there is only one way to act on the card.
 *
 * `compact` is the small tile used in a side column (Profile page): a squarer
 * photo and two lines of text, "age, occupation" then location.
 */
export function MatchCard({ match, action, compact = false }: { match: MatchItem; action?: React.ReactNode; compact?: boolean }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [justSent, setJustSent] = useState(false);
  const interest = justSent
    ? ({ kind: "sent" } as const)
    : interestActionFor(match.interest_status, match.interest_direction);
  const heartFilled = interest.kind === "sent" || interest.kind === "connected";
  const title = [match.name, match.age].filter(Boolean).join(", ");

  return (
    <>
      <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.15 }} className="relative w-full">
        <Link href={`/dashboard/profile/${match.id}`} className="member-card block w-full overflow-hidden text-left">
          <div className={cn("relative w-full overflow-hidden bg-wed-blush", compact ? "aspect-[5/4]" : "aspect-[16/10]")}>
            {match.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mediaVariant(match.photo_url, "md")}
                srcSet={mediaSrcSet(match.photo_url)}
                sizes="(max-width: 640px) 50vw, 300px"
                alt={match.name}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-[center_22%]"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 font-heading text-3xl text-wed-mulberry/35">
                {match.photo_locked ? <Lock className="h-6 w-6" strokeWidth={1.6} /> : match.name.charAt(0)}
                {match.photo_locked && <span className="font-sans text-[11px]">Photo protected</span>}
              </div>
            )}
            {match.is_online && (
              <span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Online
              </span>
            )}
          </div>
          {compact ? (
            <div className="flex flex-col gap-0.5 px-2.5 pb-2.5 pt-2">
              <p className="truncate text-[12px] font-semibold text-member-ink">{[match.age, match.occupation].filter(Boolean).join(", ") || match.name}</p>
              <p className="truncate text-[11px] text-member-muted">{match.location || match.profile_code}</p>
            </div>
          ) : (
          <div className="flex flex-col gap-0.5 px-3 pb-3 pt-2.5">
            <p className="flex items-center gap-1 text-[13.5px] font-semibold text-member-ink">
              <span className="truncate">{title}</span>
              {match.is_selfie_verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-wed-fuchsia" />}
            </p>
            <p className="truncate text-xs text-member-muted">{match.occupation || match.profile_code}</p>
            {match.location && (
              <p className="flex items-center gap-1.5 truncate text-xs text-member-muted">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-wed-fuchsia" strokeWidth={1.6} />
                <span className="truncate">{match.location}</span>
              </p>
            )}
            {match.highest_qualification && (
              <p className="flex items-center gap-1.5 truncate text-xs text-member-muted">
                <GraduationCap className="h-3.5 w-3.5 shrink-0 text-wed-fuchsia" strokeWidth={1.6} />
                <span className="truncate">{match.highest_qualification}</span>
              </p>
            )}
          </div>
          )}
        </Link>

        {!action &&
          (interest.kind === "send" ? (
            <button type="button" onClick={() => setDialogOpen(true)} title={HEART_TITLE.send} aria-label={`Send interest to ${match.name}`} className={cn(HEART_BUTTON, compact && HEART_COMPACT)}>
              <Heart className="h-[17px] w-[17px]" strokeWidth={1.8} />
            </button>
          ) : (
            <span title={HEART_TITLE[interest.kind]} className={cn(HEART_BUTTON, compact && HEART_COMPACT, "cursor-default")}>
              <Heart className={cn("h-[17px] w-[17px]", heartFilled && "fill-wed-fuchsia")} strokeWidth={1.8} />
            </span>
          ))}

        {action}
      </motion.div>

      {/* Outside the motion wrapper: its hover transform would otherwise
          become the containing block of the dialog's fixed overlay. */}
      {!action && (
        <SendInterestDialog
          recipient={{ id: match.id, name: match.name }}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          onSent={() => setJustSent(true)}
        />
      )}
    </>
  );
}

export function MatchCardSkeleton() {
  return (
    <div className="member-card w-full animate-pulse overflow-hidden">
      <div className="aspect-[16/10] w-full bg-wed-blush" />
      <div className="flex flex-col gap-2 px-3 pb-3 pt-2.5">
        <div className="h-3.5 w-3/5 rounded bg-wed-blush" />
        <div className="h-2.5 w-2/5 rounded bg-wed-blush/70" />
        <div className="h-2.5 w-3/4 rounded bg-wed-blush/70" />
      </div>
    </div>
  );
}

/** Member card grid: 2 columns on a phone, up to 6 on a wide screen. Keep
 *  the column counts in step with .member-one-row in app/globals.css. */
export const MATCH_GRID_CLASS =
  "grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))] md:grid-cols-[repeat(4,minmax(0,1fr))] xl:grid-cols-[repeat(5,minmax(0,1fr))] min-[87.5rem]:grid-cols-[repeat(6,minmax(0,1fr))]";
