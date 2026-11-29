"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { MatchCard } from "@/components/dashboard/MatchCard";
import { extractApiErrorMessage } from "@/lib/api/client";
import { getRecommendations, type MatchItem } from "@/lib/api/discovery";
import { ProfileCard } from "./ProfileCards";

const SHOWN = 8;

/**
 * Horizontal strip of recommended members. The list is resolved on the server
 * from the signed-in member's own profile and partner preferences
 * (GET /profiles/discovery/recommendations): a bride gets grooms, a groom
 * gets brides.
 */
export function RecommendedMatchesCard() {
  const [items, setItems] = useState<MatchItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    getRecommendations(SHOWN)
      .then((data) => {
        if (!cancelled) setItems(data.items);
      })
      .catch((err) => {
        if (!cancelled) setError(extractApiErrorMessage(err, "Could not load your recommendations"));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const scrollNext = () => {
    const strip = stripRef.current;
    if (!strip) return;
    const atEnd = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 4;
    strip.scrollTo({ left: atEnd ? 0 : strip.scrollLeft + strip.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <ProfileCard
      title="Recommended Matches"
      className="no-print"
      action={
        <Link href="/dashboard/matches" className="shrink-0 text-[13px] font-semibold text-wed-fuchsia hover:underline">
          View All
        </Link>
      }
    >
      {error ? (
        <p className="flex flex-1 items-center justify-center py-6 text-center text-[13px] text-member-muted">{error}</p>
      ) : items === null ? (
        <div className="flex gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-[160px] w-[136px] shrink-0 animate-pulse rounded-2xl bg-wed-blush" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="flex flex-1 items-center justify-center py-6 text-center text-[13px] leading-relaxed text-member-muted">
          No recommendations yet. New members are approved every day.
        </p>
      ) : (
        <div className="relative flex-1">
          <div ref={stripRef} className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-1 pr-8">
            {items.map((match) => (
              <div key={match.id} className="w-[136px] shrink-0 snap-start">
                <MatchCard match={match} compact />
              </div>
            ))}
          </div>
          {items.length > 2 && (
            <button
              type="button"
              onClick={scrollNext}
              aria-label="Show more recommended matches"
              className="absolute right-0 top-[42px] flex h-8 w-8 items-center justify-center rounded-full bg-wed-mulberry text-white shadow-[0_4px_12px_-4px_rgb(100_22_48_/_0.6)] transition hover:brightness-110"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={2} />
            </button>
          )}
        </div>
      )}
    </ProfileCard>
  );
}
