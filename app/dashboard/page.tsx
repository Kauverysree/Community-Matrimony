"use client";

import { useState } from "react";

import { useAuthStore } from "@/lib/stores/auth-store";
import { DEMO_BRIDE_PROFILE, isBridePreviewUser, type DemoProfile } from "@/lib/demo/bride-profile";
import { Button } from "@/components/ui/button";
import { DashboardHero } from "@/components/dashboard/DashboardHero";
import { QuickNavGrid } from "@/components/dashboard/QuickNavGrid";
import { DailyRecommendations } from "@/components/dashboard/DailyRecommendations";
import { NewMatchesGrid } from "@/components/dashboard/NewMatchesGrid";
import { MutualMatchesSection } from "@/components/dashboard/MutualMatchesSection";
import { VisitorsTimeline } from "@/components/dashboard/VisitorsTimeline";
import { RecentlyJoinedSection } from "@/components/dashboard/RecentlyJoinedSection";
import { HoroscopeWidget } from "@/components/dashboard/HoroscopeWidget";
import { MembershipWidget } from "@/components/dashboard/MembershipWidget";
import { MessagesWidget } from "@/components/dashboard/MessagesWidget";
import { NotificationsWidget } from "@/components/dashboard/NotificationsWidget";
import { InsightsCard } from "@/components/dashboard/InsightsCard";
import { SearchFiltersPanel } from "@/components/dashboard/SearchFiltersPanel";

/** Real (non-demo) accounts don't have profile data yet — fall back to placeholders
 * built from what auth actually returns, so the dashboard never crashes. */
function fallbackProfile(email: string | undefined): DemoProfile {
  return {
    name: email ?? "Member",
    age: 0,
    height: "—",
    education: "—",
    profession: "—",
    religion: "—",
    community: "—",
    subCaste: "—",
    rasi: "—",
    nakshatra: "—",
    profileId: "—",
    star: "—",
    location: "—",
    membershipTier: "Silver",
    lastLogin: "—",
    membershipExpiry: "—",
    profileCompletion: 20,
  };
}

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const [searchOpen, setSearchOpen] = useState(false);

  const profile = isBridePreviewUser(user) ? DEMO_BRIDE_PROFILE : fallbackProfile(user?.email);

  return (
    <>
      <DashboardHero
        name={profile.name}
        profileId={profile.profileId}
        profileCompletion={profile.profileCompletion}
        lastLogin={profile.lastLogin}
        membershipExpiry={profile.membershipExpiry}
      />

      <DailyRecommendations />

      <QuickNavGrid />

      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => setSearchOpen(true)}>
          Open Search Filters
        </Button>
      </div>

      <NewMatchesGrid />
      <MutualMatchesSection />
      <VisitorsTimeline />
      <RecentlyJoinedSection />
      <HoroscopeWidget />
      <MembershipWidget currentTier={profile.membershipTier} />
      <MessagesWidget />
      <NotificationsWidget />
      <InsightsCard profileCompletion={profile.profileCompletion} />

      <SearchFiltersPanel open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
