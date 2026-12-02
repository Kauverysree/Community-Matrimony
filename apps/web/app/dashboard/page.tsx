"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Camera, Crown, ScrollText, ShieldCheck, type LucideIcon } from "lucide-react";

import { extractApiErrorMessage } from "@/lib/api/client";
import { getMutualMatches, getMyVisitors, getNewMatches, getRecommendations, type MatchItem } from "@/lib/api/discovery";
import { getMyProfile, type ApiProfile } from "@/lib/api/profiles";
import { getMySubscription } from "@/lib/api/revenue";
import { useAuthStore } from "@/lib/stores/auth-store";

import { membershipTierLabel } from "@/components/dashboard/MembershipWidget";
import { ProfileStrip } from "@/components/dashboard/ProfileStrip";
import { ProfileSummaryCard } from "@/components/dashboard/ProfileSummaryCard";

const STRIP_LIMIT = 12;

/** A list request's state: null while loading, then the items or an error. */
interface Loaded {
  items: MatchItem[] | null;
  error: string | null;
}
const LOADING: Loaded = { items: null, error: null };

function useMatchList(load: () => Promise<MatchItem[]>, errorText: string): Loaded {
  const [state, setState] = useState<Loaded>(LOADING);
  useEffect(() => {
    let cancelled = false;
    load()
      .then((items) => {
        if (!cancelled) setState({ items, error: null });
      })
      .catch((err) => {
        if (!cancelled) setState({ items: null, error: extractApiErrorMessage(err, errorText) });
      });
    return () => {
      cancelled = true;
    };
    // `load` is a module-level function per call site; run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return state;
}

function CompleteProfileTile({ icon: Icon, label, href }: { icon: LucideIcon; label: string; href: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-xl bg-white px-5 py-4 shadow-[0_2px_10px_-4px_rgb(100_22_48_/_0.15)] transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-wed-blush text-wed-fuchsia">
        <Icon className="h-5 w-5" strokeWidth={1.7} />
      </span>
      <span className="text-[15px] font-semibold text-member-ink">{label}</span>
    </Link>
  );
}

/** Completion score with the next steps still open for this member. */
function CompleteProfileCard({ profile }: { profile: ApiProfile }) {
  const completion = Math.max(0, Math.min(100, profile.completion_percent ?? 0));
  const tiles: { icon: LucideIcon; label: string; href: string }[] = [];
  if (!profile.profile_picture_url) tiles.push({ icon: Camera, label: "Add Photo(s)", href: "/dashboard/photos-horoscope" });
  if (!profile.is_selfie_verified) tiles.push({ icon: ShieldCheck, label: "Verify Profile", href: "/dashboard/photos-horoscope" });
  if (!profile.horoscope_pdf_url) tiles.push({ icon: ScrollText, label: "Add Horoscope", href: "/dashboard/photos-horoscope" });
  if (completion >= 100 && tiles.length === 0) return null;

  return (
    <section className="rounded-2xl bg-wed-blush/60 p-5 sm:p-6">
      <h2 className="text-[21px] font-semibold text-member-ink">Complete Your Profile</h2>
      <div className="mt-1 flex items-center gap-3 text-[13.5px] text-member-ink/80">
        <span>Profile completeness score {completion}%</span>
        <span className="h-2 w-16 overflow-hidden rounded-full bg-white">
          <span className="block h-full rounded-full bg-wed-fuchsia" style={{ width: `${completion}%` }} />
        </span>
      </div>
      {tiles.length > 0 ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {tiles.map((t) => (
            <CompleteProfileTile key={t.label} {...t} />
          ))}
        </div>
      ) : (
        <Link href="/dashboard/my-profile" className="mt-4 inline-flex text-[14px] font-semibold text-wed-fuchsia hover:underline">
          Fill in the remaining profile details
        </Link>
      )}
    </section>
  );
}

function UpgradeBanner() {
  return (
    <section className="flex flex-col items-start gap-3 rounded-2xl border border-wed-rose/50 bg-gradient-to-r from-wed-blush to-white p-6 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-[21px] font-semibold text-member-ink">Become a paid member</h2>
        <p className="mt-1 text-[14px] text-member-ink/80">Call, message and view contact details of the matches you like.</p>
      </div>
      <Link href="/dashboard/membership" className="btn-brand-gradient inline-flex h-10 shrink-0 items-center gap-2 px-6 text-[14px] font-semibold">
        <Crown className="h-4 w-4" /> View plans
      </Link>
    </section>
  );
}

/**
 * Member home. Left: the member's own card. Right: profile completion, then
 * one scrollable row per match list. Every list is resolved on the server
 * from the signed-in member's profile (a bride sees grooms, a groom brides;
 * see auth-service DiscoveryService) - nothing here is a placeholder value.
 */
export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const setProfile = useAuthStore((state) => state.setProfile);
  const [plan, setPlan] = useState<string | null>(null);
  const [preferenceFiltered, setPreferenceFiltered] = useState(true);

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
    getMySubscription().then((sub) => {
      if (!cancelled) setPlan(membershipTierLabel(sub));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const daily = useMatchList(async () => {
    const rec = await getRecommendations(STRIP_LIMIT);
    setPreferenceFiltered(rec.preference_filtered);
    return [...rec.items].sort((a, b) => b.compatibility - a.compatibility);
  }, "Could not load your recommendations");
  const fresh = useMatchList(() => getNewMatches("week", STRIP_LIMIT), "Could not load new matches");
  const mutual = useMatchList(() => getMutualMatches(STRIP_LIMIT), "Could not load mutual matches");
  const visitors = useMatchList(() => getMyVisitors(STRIP_LIMIT), "Could not load your visitors");

  const displayName = profile?.name ?? user?.full_name ?? user?.email ?? "Member";
  const isFree = plan !== null && plan.toLowerCase().startsWith("free");

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <aside className="member-card hidden p-6 lg:sticky lg:top-[92px] lg:block">
        <ProfileSummaryCard profile={profile} fallbackName={displayName} plan={plan} />
      </aside>

      <div className="flex min-w-0 flex-col gap-7">
        {profile && <CompleteProfileCard profile={profile} />}

        <div className="member-card flex min-w-0 flex-col gap-7 p-5 sm:p-6">
          <ProfileStrip
            title="Daily Recommendations"
            description={preferenceFiltered ? "Recommended matches for today" : "Approved members - set partner preferences to refine these"}
            items={daily.items}
            error={daily.error}
            emptyText="No recommendations yet. Complete your partner preferences so we can match you better."
            viewAllHref="/dashboard/matches?view=daily"
          />
          <ProfileStrip
            title="New Matches"
            count={fresh.items?.length}
            description="Members who match your preferences and have joined in the last 7 days"
            items={fresh.items}
            error={fresh.error}
            emptyText="No new matches in the last 7 days."
            viewAllHref="/dashboard/matches?view=new"
          />
          <ProfileStrip
            title="Mutual Matches"
            count={mutual.items?.length}
            description="Members you are connected with through an accepted interest"
            items={mutual.items}
            error={mutual.error}
            emptyText="Mutual matches appear once an interest is accepted."
            viewAllHref="/dashboard/matches?view=mutual"
          />
        </div>

        {isFree && <UpgradeBanner />}

        <div className="member-card min-w-0 p-5 sm:p-6">
          <ProfileStrip
            title="Who Viewed You"
            count={visitors.items?.length}
            description="Members who have viewed your profile"
            items={visitors.items}
            error={visitors.error}
            emptyText="No one has viewed your profile yet."
            viewAllHref="/dashboard/matches?view=viewed-you"
            showViewedOn
          />
        </div>
      </div>
    </div>
  );
}
