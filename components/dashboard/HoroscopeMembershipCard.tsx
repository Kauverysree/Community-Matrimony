import type { ApiProfile } from "@/lib/api/profiles";
import { HoroscopePanel } from "./HoroscopeWidget";

/**
 * Under the dashboard banner: the full-width Horoscope section. The member's
 * current plan and the Upgrade button live in the top bar (DashboardTopNav),
 * so there is no membership card here any more.
 */
export function HoroscopeMembershipCard({ profile }: { profile: ApiProfile | null }) {
  return <HoroscopePanel profile={profile} />;
}
