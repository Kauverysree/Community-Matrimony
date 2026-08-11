"use client";

import { useState } from "react";

import { MOCK_MATCHES } from "@/lib/demo/dashboard-mock";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MatchCard } from "./MatchCard";
import { SectionHeading } from "./SectionHeading";

const FILTERS = ["Today", "Yesterday", "This Week", "Premium", "Nearby", "Highly Compatible"] as const;

export function NewMatchesGrid() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("Today");

  const filtered = MOCK_MATCHES.filter((m) => {
    if (filter === "Premium") return m.premium;
    if (filter === "Nearby") return true;
    if (filter === "Highly Compatible") return m.compatibility >= 85;
    return m.addedOn === filter;
  });

  return (
    <section>
      <SectionHeading title="New Matches" subtitle="Fresh profiles matching your preferences" />
      <Tabs value={filter} onValueChange={(v) => setFilter(v as (typeof FILTERS)[number])} className="mb-4">
        <TabsList>
          {FILTERS.map((f) => (
            <TabsTrigger key={f} value={f}>
              {f}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))] lg:grid-cols-[repeat(6,minmax(0,1fr))]">
        {filtered.length === 0 ? (
          <p className="col-span-full py-8 text-center text-sm text-zinc-500">No matches in this filter yet.</p>
        ) : (
          filtered.map((profile) => <MatchCard key={profile.id} profile={profile} />)
        )}
      </div>
    </section>
  );
}
