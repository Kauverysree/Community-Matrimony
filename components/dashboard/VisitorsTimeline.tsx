"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye } from "lucide-react";

import { getMyVisitors, timeAgo, type MatchItem } from "@/lib/api/discovery";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { SectionHeading } from "./SectionHeading";

export function VisitorsTimeline() {
  const [visitors, setVisitors] = useState<MatchItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyVisitors(12)
      .then((data) => {
        if (!cancelled) setVisitors(data);
      })
      .catch(() => {
        if (!cancelled) setVisitors([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section>
      <SectionHeading title="Visitors" subtitle="People who viewed your profile" action={{ label: "View All", href: "/dashboard/profile-activity" }} />
      {visitors === null ? (
        <div className="flex gap-6 px-1 pt-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex w-24 flex-col items-center gap-1.5">
              <div className="h-12 w-12 animate-pulse rounded-full bg-wed-blush" />
              <div className="h-2.5 w-16 animate-pulse rounded bg-wed-blush" />
            </div>
          ))}
        </div>
      ) : visitors.length === 0 ? (
        <EmptyState icon={Eye} title="No visitors yet" description="Members who open your profile will appear here." />
      ) : (
        <div className="relative flex gap-6 overflow-x-auto px-1 pb-2 pt-3">
          <div className="pointer-events-none absolute left-1 right-1 top-[31px] h-px bg-wed-rose/20" />
          {visitors.map((visitor) => (
            <Link
              key={visitor.id}
              href={`/dashboard/profile/${visitor.id}`}
              className="relative flex w-24 shrink-0 flex-col items-center gap-1.5 text-center"
            >
              <Avatar src={visitor.photo_url} alt={visitor.name} size={48} className="ring-4 ring-white" />
              <p className="w-full truncate text-xs font-medium text-wed-brown">{visitor.name.split(" ")[0]}</p>
              <p className="text-[11px] text-zinc-400">{timeAgo(visitor.viewed_at)}</p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
