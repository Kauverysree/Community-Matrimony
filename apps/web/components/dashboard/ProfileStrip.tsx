"use client";

import { useRef } from "react";
import Link from "next/link";
import { BadgeCheck, ChevronLeft, ChevronRight, Lock } from "lucide-react";

import type { MatchItem } from "@/lib/api/discovery";
import { mediaSrcSet, mediaVariant } from "@/lib/media/url";

function formatViewedOn(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}

function StripTile({ match, showViewedOn }: { match: MatchItem; showViewedOn: boolean }) {
  const meta = [match.age ? `${match.age} Yrs` : null, match.height].filter(Boolean).join(", ");
  return (
    <Link href={`/dashboard/profile/${match.id}`} className="group w-[168px] shrink-0 snap-start sm:w-[176px]">
      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-wed-blush">
        {match.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={mediaVariant(match.photo_url, "md")}
            srcSet={mediaSrcSet(match.photo_url)}
            sizes="180px"
            alt={match.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-[center_22%] transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 font-heading text-4xl text-wed-mulberry/35">
            {match.photo_locked ? <Lock className="h-6 w-6" strokeWidth={1.6} /> : match.name.charAt(0)}
            {match.photo_locked && <span className="font-sans text-[11px]">Photo protected</span>}
          </div>
        )}
        {match.is_online && (
          <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Online
          </span>
        )}
      </div>
      <p className="mt-2 flex items-center gap-1 text-[13.5px] font-semibold text-member-ink">
        <span className="truncate">{match.name}</span>
        {match.is_selfie_verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-wed-fuchsia" />}
      </p>
      {meta && <p className="text-[12px] text-member-muted">{meta}</p>}
      {showViewedOn && match.viewed_at && <p className="mt-0.5 text-[12px] text-member-muted">Viewed on : {formatViewedOn(match.viewed_at)}</p>}
    </Link>
  );
}

/**
 * One Home section: title with a count, a line of description, a single
 * scrollable row of square photo tiles with arrow buttons, and a "View all"
 * pill under it. Loading, error and empty states keep the same height.
 */
export function ProfileStrip({
  title,
  count,
  description,
  items,
  error,
  emptyText,
  viewAllHref,
  showViewedOn = false,
  aside,
}: {
  title: string;
  count?: number | null;
  description: string;
  items: MatchItem[] | null;
  error?: string | null;
  emptyText: string;
  viewAllHref: string;
  showViewedOn?: boolean;
  aside?: React.ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const scrollBy = (dir: 1 | -1) => scroller.current?.scrollBy({ left: dir * 380, behavior: "smooth" });

  return (
    <section className="min-w-0 border-b border-member-line pb-7 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[21px] font-semibold text-member-ink">
            {title}
            {typeof count === "number" && ` (${count.toLocaleString()})`}
          </h2>
          <p className="mt-0.5 text-[13.5px] text-member-ink/80">{description}</p>
        </div>
        {aside}
      </div>

      {error ? (
        <p className="mt-5 rounded-xl bg-wed-blush/50 px-4 py-6 text-center text-[13px] text-member-muted">{error}</p>
      ) : items === null ? (
        <div className="mt-5 flex gap-4 overflow-hidden">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="w-[176px] shrink-0 animate-pulse">
              <div className="aspect-square rounded-xl bg-wed-blush" />
              <div className="mt-2 h-3 w-3/5 rounded bg-wed-blush" />
              <div className="mt-1.5 h-2.5 w-2/5 rounded bg-wed-blush/70" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="mt-5 rounded-xl bg-wed-blush/50 px-4 py-6 text-center text-[13px] text-member-muted">{emptyText}</p>
      ) : (
        <>
          <div className="relative mt-5">
            <div ref={scroller} className="flex snap-x gap-4 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {items.map((m) => (
                <StripTile key={m.id} match={m} showViewedOn={showViewedOn} />
              ))}
            </div>
            {items.length > 4 && (
              <>
                <button
                  type="button"
                  onClick={() => scrollBy(-1)}
                  aria-label={`Scroll ${title} left`}
                  className="absolute -left-3 top-[76px] hidden h-8 w-8 items-center justify-center rounded-full bg-white text-member-ink shadow-md hover:text-wed-fuchsia sm:flex"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollBy(1)}
                  aria-label={`Scroll ${title} right`}
                  className="absolute -right-3 top-[76px] hidden h-8 w-8 items-center justify-center rounded-full bg-white text-member-ink shadow-md hover:text-wed-fuchsia sm:flex"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
          <div className="mt-6 flex justify-center">
            <Link
              href={viewAllHref}
              className="inline-flex h-9 w-full max-w-[340px] items-center justify-center gap-1 rounded-full border border-wed-fuchsia bg-wed-blush/40 text-[14px] font-semibold text-wed-fuchsia transition-colors hover:bg-wed-blush"
            >
              View all <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
