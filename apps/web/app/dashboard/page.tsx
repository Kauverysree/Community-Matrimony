"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, Heart, MessageCircle, Users } from "lucide-react";

import { getDashboardStats, type DashboardStats } from "@/lib/api/discovery";
import { getMyProfile } from "@/lib/api/profiles";
import { getMySubscription } from "@/lib/api/revenue";
import { useAuthStore } from "@/lib/stores/auth-store";
import { selectUnreadTotal, useChatStore } from "@/lib/stores/chat-store";

import { DashboardCover } from "@/components/dashboard/DashboardCover";
import { MemberStatCard, MemberStatRow } from "@/components/dashboard/MemberStatCard";
import { DailyRecommendations } from "@/components/dashboard/DailyRecommendations";
import { NewMatchesGrid } from "@/components/dashboard/NewMatchesGrid";
import { MutualMatchesSection } from "@/components/dashboard/MutualMatchesSection";
import { VisitorsTimeline } from "@/components/dashboard/VisitorsTimeline";
import { RecentlyJoinedSection } from "@/components/dashboard/RecentlyJoinedSection";
import { HoroscopeMembershipCard } from "@/components/dashboard/HoroscopeMembershipCard";
import { membershipTierLabel } from "@/components/dashboard/MembershipWidget";
import { MessagesWidget } from "@/components/dashboard/MessagesWidget";
import { NotificationsWidget } from "@/components/dashboard/NotificationsWidget";
import { InsightsCard } from "@/components/dashboard/InsightsCard";

/**
 * Member home. Everything on this page is resolved from the signed-in
 * member's own profile on the server: a bride is shown grooms, a groom is
 * shown brides (see auth-service DiscoveryService). The four stat cards,
 * the greeting and every section below read from the API - nothing here is
 * a placeholder value.
 */
export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const setProfile = useAuthStore((state) => state.setProfile);
  const unreadFromStore = useChatStore(selectUnreadTotal);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [membershipTier, setMembershipTier] = useState<string | null>(null);
  const [widgetUnread, setWidgetUnread] = useState<number | null>(null);

  useEffect(() => {
    if (profile) return;
    let cancelled = false;
    getMyProfile()
      .then((p) => {
        if (!cancelled) setProfile(p);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [profile, setProfile]);

  useEffect(() => {
    let cancelled = false;
    getDashboardStats()
      .then((s) => {
        if (!cancelled) setStats(s);
      })
      .catch(() => {
        if (!cancelled) setStats({ new_matches: 0, interests_received: 0, interests_sent: 0, mutual_matches: 0, profile_visitors_week: 0, photo_requests_pending: 0, profile_completion: 0 });
      });
    getMySubscription().then((sub) => {
      if (!cancelled) setMembershipTier(membershipTierLabel(sub));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const onUnreadCount = useCallback((count: number) => setWidgetUnread(count), []);

  const displayName = profile?.name ?? user?.full_name ?? user?.email ?? "Member";
  const completion = profile?.completion_percent ?? stats?.profile_completion ?? 0;
  const unreadMessages = widgetUnread ?? unreadFromStore;

  return (
    <>
      <DashboardCover name={displayName} profileCompletion={completion} membershipTier={membershipTier ?? "Free"} />

      <HoroscopeMembershipCard profile={profile} />

      <MemberStatRow>
        <MemberStatCard icon={Users} value={stats ? stats.new_matches : "…"} label="New Matches" hint="Matching your preferences this week" href="/dashboard/matches" index={0} />
        <MemberStatCard icon={Heart} value={stats ? stats.interests_received : "…"} label="Interests Received" hint="Awaiting your reply" href="/dashboard/interests" index={1} />
        <MemberStatCard icon={Eye} value={stats ? stats.profile_visitors_week : "…"} label="Profile Visitors" hint="This week" href="/dashboard/profile-activity" index={2} />
        <MemberStatCard icon={MessageCircle} value={unreadMessages} label="Messages" hint="Unread messages" href="/dashboard/messages" index={3} />
      </MemberStatRow>

      <DailyRecommendations />

      <NewMatchesGrid myDistrict={profile?.district} myState={profile?.state} />
      <MutualMatchesSection />
      <VisitorsTimeline />
      <RecentlyJoinedSection />
      <MessagesWidget onUnreadCount={onUnreadCount} />
      <NotificationsWidget />
      <InsightsCard profile={profile} stats={stats} />
    </>
  );
}
