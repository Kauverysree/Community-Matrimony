"use client";

import { Briefcase, CalendarHeart, Camera, Compass, Globe, NotebookPen, Play } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ComingSoon } from "@/components/dashboard/ComingSoon";
import { COMMUNITY_POSTS, SOCIAL_LINKS } from "@/lib/demo/matrimony-mock";

// lucide-react no longer ships trademarked brand icons; generic stand-ins
// represent the social links row (mirrors DashboardFooter.tsx).
const SOCIAL_ICONS: Record<string, typeof Compass> = {
  instagram: Camera,
  facebook: Globe,
  youtube: Play,
  linkedin: Briefcase,
};

export default function CommunityPage() {
  return (
    <>
      <ModuleHeader icon={Compass} title="Community" description="Marriage tips, relationship articles, and events from our community." />

      <div className="flex flex-wrap gap-2">
        {SOCIAL_LINKS.map((s) => {
          const Icon = SOCIAL_ICONS[s.id] ?? Compass;
          return (
            <ComingSoon
              key={s.id}
              triggerClassName="inline-flex items-center gap-1.5 rounded-full border border-wed-rose/50 px-3.5 py-1.5 text-xs font-medium text-wed-mulberry hover:bg-wed-blush"
            >
              <Icon className="h-3.5 w-3.5" /> Follow on {s.label}
            </ComingSoon>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {COMMUNITY_POSTS.map((p) => (
          <Card key={p.id} className="border-wed-rose/30">
            <CardContent className="flex flex-col gap-2 p-5">
              <div className="flex items-center justify-between">
                <Badge variant="secondary" className="flex items-center gap-1">
                  {p.type === "Community Event" ? <CalendarHeart className="h-3 w-3" /> : <NotebookPen className="h-3 w-3" />}
                  {p.type}
                </Badge>
                <span className="text-xs text-zinc-400">{p.timeAgo}</span>
              </div>
              <h3 className="text-base font-semibold text-wed-mulberry">{p.title}</h3>
              <ComingSoon triggerClassName="w-fit text-xs font-medium text-wed-flamingo hover:underline">
                Read more →
              </ComingSoon>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
