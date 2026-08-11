"use client";

import { Heart, Sparkles, Users, Gem, Clock } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MatchCard } from "@/components/dashboard/MatchCard";
import { MOCK_MATCHES } from "@/lib/demo/dashboard-mock";

const ALL = MOCK_MATCHES;
const NEW = MOCK_MATCHES.filter((m) => m.addedOn === "Today" || m.recentlyJoined);
const RECOMMENDED = [...MOCK_MATCHES].sort((a, b) => b.compatibility - a.compatibility).slice(0, 6);
const RECENTLY_ACTIVE = MOCK_MATCHES.filter((m) => m.online);
const MUTUAL = MOCK_MATCHES.filter((m) => m.mutualInterest);
const PREMIUM = MOCK_MATCHES.filter((m) => m.premium);

function MatchGrid({ profiles, emptyLabel }: { profiles: typeof MOCK_MATCHES; emptyLabel: string }) {
  if (profiles.length === 0) {
    return <EmptyState icon={Heart} title="Nothing here yet" description={emptyLabel} />;
  }
  return (
    <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))] lg:grid-cols-[repeat(6,minmax(0,1fr))]">
      {profiles.map((p) => (
        <MatchCard key={p.id} profile={p} />
      ))}
    </div>
  );
}

export default function MatchesPage() {
  return (
    <>
      <ModuleHeader icon={Heart} title="Matches" description="Discover profiles handpicked for you and track who's most compatible." />

      <StatTileRow>
        <StatTile icon={Users} label="All Matches" value={ALL.length} />
        <StatTile icon={Sparkles} label="New Matches" value={NEW.length} />
        <StatTile icon={Heart} label="Mutual Matches" value={MUTUAL.length} />
        <StatTile icon={Gem} label="Premium Matches" value={PREMIUM.length} />
      </StatTileRow>

      <Tabs defaultValue="daily">
        <TabsList>
          <TabsTrigger value="daily">Daily Recommendations</TabsTrigger>
          <TabsTrigger value="all">All Matches</TabsTrigger>
          <TabsTrigger value="new">New Matches</TabsTrigger>
          <TabsTrigger value="recommended">Recommended</TabsTrigger>
          <TabsTrigger value="active">Recently Active</TabsTrigger>
          <TabsTrigger value="mutual">Mutual</TabsTrigger>
          <TabsTrigger value="premium">Premium</TabsTrigger>
        </TabsList>

        <TabsContent value="daily">
          <MatchGrid profiles={RECOMMENDED.slice(0, 3)} emptyLabel="Check back tomorrow for fresh daily picks." />
        </TabsContent>
        <TabsContent value="all">
          <MatchGrid profiles={ALL} emptyLabel="No matches found for your preferences yet." />
        </TabsContent>
        <TabsContent value="new">
          <MatchGrid profiles={NEW} emptyLabel="No new matches in the last 24 hours." />
        </TabsContent>
        <TabsContent value="recommended">
          <MatchGrid profiles={RECOMMENDED} emptyLabel="We need a bit more profile info to recommend matches." />
        </TabsContent>
        <TabsContent value="active">
          <MatchGrid profiles={RECENTLY_ACTIVE} emptyLabel="No one from your matches is online right now." />
        </TabsContent>
        <TabsContent value="mutual">
          <MatchGrid profiles={MUTUAL} emptyLabel="Mutual matches appear once you both express interest." />
        </TabsContent>
        <TabsContent value="premium">
          <MatchGrid profiles={PREMIUM} emptyLabel="No premium matches available right now." />
        </TabsContent>
      </Tabs>

      <p className="flex items-center gap-1.5 text-xs text-zinc-400">
        <Clock className="h-3.5 w-3.5" /> Updated a few minutes ago
      </p>
    </>
  );
}
