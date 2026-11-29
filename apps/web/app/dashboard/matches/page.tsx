"use client";

import { useEffect, useState } from "react";
import { Activity, Clock, Heart, Sparkles, Users } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MATCH_GRID_CLASS, MatchCard, MatchCardSkeleton } from "@/components/dashboard/MatchCard";
import { getMutualMatches, getNewMatches, getRecommendations, type MatchItem } from "@/lib/api/discovery";
import { extractApiErrorMessage } from "@/lib/api/client";

const ACTIVE_WINDOW_MS = 24 * 60 * 60 * 1000;

function MatchGrid({ profiles, emptyLabel, loading }: { profiles: MatchItem[]; emptyLabel: string; loading: boolean }) {
  if (loading) {
    return (
      <div className={MATCH_GRID_CLASS}>
        {Array.from({ length: 6 }).map((_, i) => (
          <MatchCardSkeleton key={i} />
        ))}
      </div>
    );
  }
  if (profiles.length === 0) {
    return <EmptyState icon={Heart} title="Nothing here yet" description={emptyLabel} />;
  }
  return (
    <div className={MATCH_GRID_CLASS}>
      {profiles.map((p) => (
        <MatchCard key={p.id} match={p} />
      ))}
    </div>
  );
}

export default function MatchesPage() {
  const [all, setAll] = useState<MatchItem[] | null>(null);
  const [preferenceFiltered, setPreferenceFiltered] = useState(true);
  const [fresh, setFresh] = useState<MatchItem[] | null>(null);
  const [mutual, setMutual] = useState<MatchItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getRecommendations(48), getNewMatches("week", 48), getMutualMatches(48)])
      .then(([rec, newMatches, mutualMatches]) => {
        if (cancelled) return;
        setAll(rec.items);
        setPreferenceFiltered(rec.preference_filtered);
        setFresh(newMatches);
        setMutual(mutualMatches);
        setLoadedAt(new Date());
      })
      .catch((err) => {
        if (!cancelled) setError(extractApiErrorMessage(err, "Could not load your matches"));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loading = all === null;
  const items = all ?? [];
  const recommended = [...items].sort((a, b) => b.compatibility - a.compatibility).filter((m) => m.compatibility >= 70);
  const daily = [...items].sort((a, b) => b.compatibility - a.compatibility).slice(0, 12);
  const nowMs = loadedAt?.getTime() ?? 0;
  const recentlyActive = items
    .filter((m) => m.last_active_at && nowMs - new Date(m.last_active_at).getTime() <= ACTIVE_WINDOW_MS)
    .sort((a, b) => new Date(b.last_active_at!).getTime() - new Date(a.last_active_at!).getTime());

  return (
    <>
      <ModuleHeader icon={Heart} title="Matches" description="Discover profiles matched to your partner preferences and track who's most compatible." />

      {error && <EmptyState icon={Heart} title="Matches unavailable" description={error} />}

      <StatTileRow>
        <StatTile icon={Users} label="All Matches" value={all ? all.length : "…"} />
        <StatTile icon={Sparkles} label="New This Week" value={fresh ? fresh.length : "…"} />
        <StatTile icon={Heart} label="Mutual Matches" value={mutual ? mutual.length : "…"} />
        <StatTile icon={Activity} label="Active Today" value={all ? recentlyActive.length : "…"} />
      </StatTileRow>

      {!loading && !preferenceFiltered && (
        <p className="text-xs text-zinc-500">
          Showing all approved members because no partner preferences are set yet - add them on My Profile to refine your matches.
        </p>
      )}

      <Tabs defaultValue="daily">
        <TabsList>
          <TabsTrigger value="daily">Daily Recommendations</TabsTrigger>
          <TabsTrigger value="all">All Matches</TabsTrigger>
          <TabsTrigger value="new">New Matches</TabsTrigger>
          <TabsTrigger value="recommended">Highly Compatible</TabsTrigger>
          <TabsTrigger value="active">Recently Active</TabsTrigger>
          <TabsTrigger value="mutual">Mutual</TabsTrigger>
        </TabsList>

        <TabsContent value="daily">
          <MatchGrid loading={loading} profiles={daily} emptyLabel="Check back tomorrow for fresh daily picks." />
        </TabsContent>
        <TabsContent value="all">
          <MatchGrid loading={loading} profiles={items} emptyLabel="No matches found for your preferences yet." />
        </TabsContent>
        <TabsContent value="new">
          <MatchGrid loading={fresh === null} profiles={fresh ?? []} emptyLabel="No new matches in the last 7 days." />
        </TabsContent>
        <TabsContent value="recommended">
          <MatchGrid loading={loading} profiles={recommended} emptyLabel="Add more partner preferences on My Profile to get highly compatible matches." />
        </TabsContent>
        <TabsContent value="active">
          <MatchGrid loading={loading} profiles={recentlyActive} emptyLabel="None of your matches were active in the last 24 hours." />
        </TabsContent>
        <TabsContent value="mutual">
          <MatchGrid loading={mutual === null} profiles={mutual ?? []} emptyLabel="Mutual matches appear once you both accept each other's interest." />
        </TabsContent>
      </Tabs>

      {loadedAt && (
        <p className="flex items-center gap-1.5 text-xs text-zinc-400">
          <Clock className="h-3.5 w-3.5" /> Updated {loadedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </p>
      )}
    </>
  );
}
