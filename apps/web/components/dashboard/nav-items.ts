import {
  CircleQuestionMark,
  Crown,
  Heart,
  Home,
  MessageCircle,
  Search,
  Settings,
  Star,
  User,
  type LucideIcon,
} from "lucide-react";

/** Live counts a nav item can show as a badge (see DashboardSideNav). */
export type NavBadgeKey = "newMatches" | "unreadMessages";

export interface MemberNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: NavBadgeKey;
}

const HOME: MemberNavItem = { label: "Home", href: "/dashboard", icon: Home };
const MATCHES: MemberNavItem = { label: "Matches", href: "/dashboard/matches", icon: Heart, badge: "newMatches" };
const INTERESTS: MemberNavItem = { label: "Interests", href: "/dashboard/interests", icon: Star };
const MESSAGES: MemberNavItem = { label: "Messages", href: "/dashboard/messages", icon: MessageCircle, badge: "unreadMessages" };
const SEARCH: MemberNavItem = { label: "Search", href: "/dashboard/search", icon: Search };
const PROFILE: MemberNavItem = { label: "Profile", href: "/dashboard/my-profile", icon: User };
const MEMBERSHIP: MemberNavItem = { label: "Membership", href: "/dashboard/membership", icon: Crown };
const SETTINGS: MemberNavItem = { label: "Settings", href: "/dashboard/settings", icon: Settings };
const HELP: MemberNavItem = { label: "Help & Support", href: "/dashboard/help-support", icon: CircleQuestionMark };

/** Sidebar, top section. The same destinations use the same icon everywhere.
 *  Notifications is the bell in the top bar, not a sidebar row. Only pages
 *  backed by live data are listed: Community, Events and Success Stories
 *  come back here once they are. */
export const SIDEBAR_MAIN_ITEMS: MemberNavItem[] = [HOME, MATCHES, INTERESTS, MESSAGES, SEARCH];

/** Sidebar, under the "My Account" label. */
export const SIDEBAR_ACCOUNT_ITEMS: MemberNavItem[] = [PROFILE, MEMBERSHIP, SETTINGS, HELP];

/** Links in the top bar, in order. Notification is the bell menu after them. */
export const TOPBAR_ITEMS: MemberNavItem[] = [HOME, MATCHES, INTERESTS, MESSAGES, SEARCH];

/** Bottom bar on phones. */
export const MOBILE_ITEMS: MemberNavItem[] = [HOME, MATCHES, INTERESTS, MESSAGES, SEARCH];

export function isNavItemActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}
