"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

import { getNewMatches, type MatchItem, type NewMatchWindow } from "@/lib/api/discovery";
import { extractApiErrorMessage } from "@/lib/api/client";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { MATCH_GRID_CLASS, MatchCard, MatchCardSkeleton } from "./MatchCard";
import { SectionHeading } from "./SectionHeading";

// Server windows (created_at based) plus two client-side views over the
// same week's results - the server already returns the compatibility score
// and district, so "Highly Compatible" / "Nearby" don't need another call.
const FILTERS = [
  { key: "today", label: "Today", window: "today" as NewMatchWindow },
  { key: "yesterday", label: "Yesterday", window: "yesterday" as NewMatchWindow },
  { key: "week", label: "This Week", window: "week" as NewMatchWindow },
  { key: "compatible", label: "Highly Compatible", window: "week" as NewMatchWindow },
  { key: "nearby", label: "Nearby", window: "week" as NewMatchWindow },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

// One row on the dashboard (see .member-one-row in globals.css); the full
// list is on the Matches page behind "View All".
const ONE_ROW = `${MATCH_GRID_CLASS} member-one-row`;
const ROW_MAX = 6;

export function NewMatchesGrid({ myDistrict, myState }: { myDistrict?: string | null; myState?: string | null }) {
  const [filter, setFilter] = useState<FilterKey>("week");
  // Results cached per server window so switching tabs is instant and the
  // effect never has to reset state synchronously.
  const [byWindow, setByWindow] = useState<Partial<Record<NewMatchWindow, MatchItem[]>>>({});
  const [error, setError] = useState<string | null>(null);

  const config = FILTERS.find((f) => f.key === filter) ?? FILTERS[2];
  const items = byWindow[config.window] ?? null;

  useEffect(() => {
    if (byWindow[config.window]) return;
    let cancelled = false;
    getNewMatches(config.window, 24)
      .then((data) => {
        if (!cancelled) setByWindow((prev) => ({ ...prev, [config.window]: data }));
      })
      .catch((err) => {
        if (!cancelled) setError(extractApiErrorMessage(err, "Could not load new matches"));
      });
    return () => {
      cancelled = true;
    };
  }, [config.window, byWindow]);

  const shown = (items ?? []).filter((m) => {
    if (filter === "compatible") return m.compatibility >= 75;
    if (filter === "nearby") {
      if (myDistrict && m.district) return m.district.toLowerCase() === myDistrict.toLowerCase();
      if (myState && m.state) return m.state.toLowerCase() === myState.toLowerCase();
      return false;
    }
    return true;
  });

  return (
    <section>
      <SectionHeading title="New Matches" subtitle="Fresh profiles matching your preferences" action={{ label: "View All", href: "/dashboard/matches" }} />
      <Tabs value={filter} onValueChange={(v) => setFilter(v as FilterKey)} className="mb-4">
        <TabsList>
          {FILTERS.map((f) => (
            <TabsTrigger key={f.key} value={f.key}>
              {f.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {error ? (
        <EmptyState icon={Sparkles} title="New matches unavailable" description={error} />
      ) : items === null ? (
        <div className={ONE_ROW}>
          {Array.from({ length: ROW_MAX }).map((_, i) => (
            <MatchCardSkeleton key={i} />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No new matches in this view"
          description={
            filter === "nearby" && !myDistrict && !myState
              ? "Add your district and state on My Profile to see members near you."
              : "Check back soon - newly approved members appear here as they join."
          }
        />
      ) : (
        <div className={ONE_ROW}>
          {shown.slice(0, ROW_MAX).map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}
        </div>
      )}
    </section>
  );
}
