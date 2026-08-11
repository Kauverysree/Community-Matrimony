import { Activity, Sparkles } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SectionHeading } from "./SectionHeading";

export function InsightsCard({ profileCompletion }: { profileCompletion: number }) {
  return (
    <section>
      <SectionHeading title="Insights & Tips" />
      <Card>
        <CardContent className="grid grid-cols-1 gap-6 divide-y divide-wed-rose/15 p-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="sm:pr-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Profile Strength</p>
            <Progress value={profileCompletion} />
            <p className="mt-2 text-xs text-zinc-500">Add 2 more photos and your horoscope details to reach 100%.</p>
          </div>

          <div className="pt-6 sm:px-6 sm:pt-0">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Recent Activity</p>
            <ul className="flex flex-col gap-1.5 text-xs text-zinc-600">
              <li className="flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-wed-flamingo" /> You viewed 4 profiles today
              </li>
              <li className="flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-wed-flamingo" /> You shortlisted 1 profile
              </li>
            </ul>
          </div>

          <div className="pt-6 sm:pl-6 sm:pt-0">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Suggested for You</p>
            <ul className="flex flex-col gap-1.5 text-xs text-zinc-600">
              <li className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-wed-gold" /> AI compatibility deep-dive
              </li>
              <li className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-wed-gold" /> Priority listing in search
              </li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
