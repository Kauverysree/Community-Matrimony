"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Loader2 } from "lucide-react";

import { getMutualMatches, timeAgo, type MatchItem } from "@/lib/api/discovery";
import { extractApiErrorMessage } from "@/lib/api/client";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SectionHeading } from "./SectionHeading";

export function MutualMatchesSection() {
  const [items, setItems] = useState<MatchItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMutualMatches(12)
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch((err) => {
        if (!cancelled) setError(extractApiErrorMessage(err, "Could not load mutual matches"));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section>
      <SectionHeading
        title="Mutual Matches"
        subtitle="You both accepted each other's interest"
        action={items && items.length > 1 ? { label: `View All (${items.length})`, href: "/dashboard/interests?box=received&status=accepted" } : undefined}
      />
      {error ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-zinc-500">{error}</CardContent>
        </Card>
      ) : items === null ? (
        <Card>
          <CardContent className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-wed-rose" />
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-zinc-500">
            No mutual matches yet - express interest to see them here.
          </CardContent>
        </Card>
      ) : (
        // One row on the dashboard: the most recent mutual match.
        <div className="flex flex-col gap-3">
          {items.slice(0, 1).map((match) => (
            <Card key={match.id}>
              <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                <div className="flex shrink-0 items-center gap-3 sm:w-64">
                  <Avatar src={match.photo_url} alt={match.name} size={44} />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 truncate text-sm font-semibold text-wed-mulberry">
                      <Heart className="h-3.5 w-3.5 shrink-0 fill-wed-flamingo text-wed-flamingo" />
                      <span className="truncate">{match.name}</span>
                    </p>
                    <p className="truncate text-xs text-zinc-500">
                      {[match.age ? `${match.age} yrs` : null, match.location].filter(Boolean).join(" • ")}
                    </p>
                    {match.matched_at && <p className="text-[11px] text-zinc-400">Matched {timeAgo(match.matched_at)}</p>}
                  </div>
                </div>

                <div className="flex-1">
                  <div className="mb-1 flex items-center justify-between text-[11px] text-zinc-500">
                    <span>Preference match</span>
                    <span className="font-medium text-wed-mulberry">{match.compatibility}%</span>
                  </div>
                  <Progress value={match.compatibility} />
                </div>

                <div className="flex shrink-0 gap-2">
                  <Link
                    href={`/dashboard/profile/${match.id}`}
                    className="inline-flex h-9 items-center justify-center rounded-full border border-wed-rose/50 px-4 text-xs font-medium text-wed-mulberry hover:bg-wed-blush"
                  >
                    View Profile
                  </Link>
                  <Link
                    href={`/dashboard/messages?profile=${match.id}`}
                    className="inline-flex h-9 items-center justify-center rounded-full bg-wed-flamingo px-5 text-xs font-semibold text-white hover:bg-wed-raspberry"
                  >
                    Message
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
