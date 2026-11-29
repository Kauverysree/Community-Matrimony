"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";

import { getRecentlyJoined, type MatchItem } from "@/lib/api/discovery";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { SectionHeading } from "./SectionHeading";

export function RecentlyJoinedSection() {
  const [items, setItems] = useState<MatchItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    getRecentlyJoined(10)
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section>
      <SectionHeading
        title="Recently Joined"
        subtitle="Latest approved members in the last two weeks"
        action={{ label: "View All", href: "/dashboard/search?sort=newest" }}
      />
      {items === null ? (
        <div className="flex gap-2 overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-[46px] w-44 shrink-0 animate-pulse rounded-full bg-wed-blush" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={Sparkles} title="No new members this fortnight" description="Recently approved members will show up here." />
      ) : (
        // One row; anything that does not fit is behind "View All".
        <div className="flex h-[46px] flex-wrap gap-2 overflow-hidden">
          {items.map((match) => (
            <Link
              key={match.id}
              href={`/dashboard/profile/${match.id}`}
              className="flex h-[46px] shrink-0 items-center gap-2 rounded-full border border-wed-rose/20 bg-white py-1.5 pl-1.5 pr-4 hover:border-wed-flamingo/40"
            >
              <Avatar src={match.photo_url} alt={match.name} size={32} />
              <span className="text-left">
                <span className="block text-xs font-medium text-wed-mulberry">{match.name}</span>
                <span className="block text-[11px] text-zinc-400">{match.location ?? match.profile_code}</span>
              </span>
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-wed-gold" />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
