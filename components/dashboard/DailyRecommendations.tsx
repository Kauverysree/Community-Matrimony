"use client";

import { useState } from "react";

import { MOCK_MATCHES } from "@/lib/demo/dashboard-mock";
import { Button } from "@/components/ui/button";
import { MatchCard } from "./MatchCard";
import { SectionHeading } from "./SectionHeading";

const ROW_SIZE = 6;

export function DailyRecommendations() {
  const [visible, setVisible] = useState(ROW_SIZE);

  return (
    <section className="min-w-0">
      <SectionHeading title="Daily Recommendations" subtitle="Curated matches picked for you today" />

      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))] lg:grid-cols-[repeat(6,minmax(0,1fr))]">
        {MOCK_MATCHES.slice(0, visible).map((profile) => (
          <MatchCard key={profile.id} profile={profile} />
        ))}
      </div>

      {visible < MOCK_MATCHES.length && (
        <div className="mt-3 flex justify-center">
          <Button variant="outline" size="sm" onClick={() => setVisible((v) => Math.min(v + ROW_SIZE, MOCK_MATCHES.length))}>
            Load more
          </Button>
        </div>
      )}
    </section>
  );
}
