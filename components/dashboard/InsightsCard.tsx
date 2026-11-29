import Link from "next/link";
import { Activity, Sparkles } from "lucide-react";

import type { DashboardStats } from "@/lib/api/discovery";
import type { ApiProfile } from "@/lib/api/profiles";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SectionHeading } from "./SectionHeading";

/** Concrete next steps derived from what is actually missing on the profile. */
function suggestions(profile: ApiProfile | null): string[] {
  if (!profile) return [];
  const tips: string[] = [];
  if (!profile.profile_picture_url) tips.push("Add a profile photo - profiles with photos get far more responses");
  if (!profile.selfie_url) tips.push("Capture your verification selfie to earn the verified badge");
  if (!profile.partner_age_range || !profile.partner_religion) tips.push("Set your partner preferences to sharpen your matches");
  if (!profile.rasi || !profile.nakshatra) tips.push("Add rasi and nakshatra for horoscope-based matching");
  if (!profile.about_me) tips.push("Write a short About Me so members know who you are");
  if (!profile.highest_qualification || !profile.occupation) tips.push("Complete education and career details");
  return tips.slice(0, 3);
}

export function InsightsCard({ profile, stats }: { profile: ApiProfile | null; stats: DashboardStats | null }) {
  const completion = profile?.completion_percent ?? 0;
  const tips = suggestions(profile);

  return (
    <section>
      <SectionHeading title="Insights & Tips" />
      <Card>
        <CardContent className="grid grid-cols-1 gap-6 divide-y divide-wed-rose/15 p-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="sm:pr-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Profile Strength</p>
            <Progress value={completion} />
            <p className="mt-2 text-xs text-zinc-500">
              {completion >= 90 ? "Your profile is nearly complete - great work." : `${completion}% complete.`}{" "}
              <Link href="/dashboard/my-profile" className="font-medium text-wed-flamingo hover:underline">
                {completion >= 90 ? "Review profile" : "Complete profile"}
              </Link>
            </p>
          </div>

          <div className="pt-6 sm:px-6 sm:pt-0">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">This Week</p>
            <ul className="flex flex-col gap-1.5 text-xs text-zinc-600">
              <li className="flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-wed-flamingo" />
                {stats ? `${stats.profile_visitors_week} member${stats.profile_visitors_week === 1 ? "" : "s"} viewed your profile` : "Loading activity…"}
              </li>
              <li className="flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-wed-flamingo" />
                {stats ? `${stats.new_matches} new match${stats.new_matches === 1 ? "" : "es"} for your preferences` : ""}
              </li>
              <li className="flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-wed-flamingo" />
                {stats ? `${stats.interests_sent} interest${stats.interests_sent === 1 ? "" : "s"} awaiting a reply` : ""}
              </li>
            </ul>
          </div>

          <div className="pt-6 sm:pl-6 sm:pt-0">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Suggested for You</p>
            {tips.length === 0 ? (
              <p className="text-xs text-zinc-500">Nothing pending - keep browsing your matches.</p>
            ) : (
              <ul className="flex flex-col gap-1.5 text-xs text-zinc-600">
                {tips.map((tip) => (
                  <li key={tip} className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-wed-gold" /> {tip}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
