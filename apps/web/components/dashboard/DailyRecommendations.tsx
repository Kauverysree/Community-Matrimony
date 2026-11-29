"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

import { getRecommendations, type MatchItem } from "@/lib/api/discovery";
import { extractApiErrorMessage } from "@/lib/api/client";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { MATCH_GRID_CLASS, MatchCard, MatchCardSkeleton } from "./MatchCard";
import { SectionHeading } from "./SectionHeading";

// One row only (up to six cards on a wide screen, fewer on narrower ones:
// see .member-one-row in globals.css). The rest are behind "View All".
const SHOWN = 6;
const ONE_ROW = `${MATCH_GRID_CLASS} member-one-row`;

export function DailyRecommendations() {
  const [items, setItems] = useState<MatchItem[] | null>(null);
  const [preferenceFiltered, setPreferenceFiltered] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getRecommendations(SHOWN)
      .then((data) => {
        if (cancelled) return;
        setItems(data.items);
        setPreferenceFiltered(data.preference_filtered);
      })
      .catch((err) => {
        if (!cancelled) setError(extractApiErrorMessage(err, "Could not load your recommendations"));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="min-w-0">
      <SectionHeading
        title="Daily Recommendations"
        subtitle={preferenceFiltered ? "Curated matches picked from your partner preferences" : "Approved members - set partner preferences to refine these"}
        action={{ label: "View All", href: "/dashboard/matches" }}
      />

      {error ? (
        <EmptyState icon={Sparkles} title="Recommendations unavailable" description={error} />
      ) : items === null ? (
        <div className={ONE_ROW}>
          {Array.from({ length: SHOWN }).map((_, i) => (
            <MatchCardSkeleton key={i} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No recommendations yet"
          description="New members are approved every day. Complete your partner preferences so we can match you better."
          action={{ label: "Set partner preferences", href: "/dashboard/my-profile" }}
        />
      ) : (
        <div className={ONE_ROW}>
          {items.slice(0, SHOWN).map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}
        </div>
      )}
    </section>
  );
}
