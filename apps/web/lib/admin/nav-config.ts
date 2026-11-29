import type { LucideIcon } from "lucide-react";
import {
  Home,
  FileText,
  LayoutDashboard,
  UserRound,
  UserRoundCheck,
  ClipboardCheck,
  FileStack,
  CreditCard,
  Wallet,
  Layers,
  Users2,
  GraduationCap,
  Briefcase,
  MapPin,
  HeartHandshake,
  BarChart3,
  BellRing,
  Newspaper,
  Megaphone,
  Settings,
  ShieldCheck,
  History,
  LifeBuoy,
  UserCog,
  Sparkles,
  Camera,
  Palette,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  /** Omit for "any admin". Set to restrict a nav entry to specific roles
   * (e.g. "super_admin" for the community-admin creation screen). */
  requiresRole?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ label: "Dashboard", href: "/admin", icon: LayoutDashboard }],
  },
  {
    label: "Profiles",
    items: [
      { label: "Bride Management", href: "/admin/brides", icon: UserRound },
      { label: "Groom Management", href: "/admin/grooms", icon: UserRoundCheck },
      { label: "Profile Approval", href: "/admin/approvals", icon: ClipboardCheck, badge: "12" },
      { label: "Photo Approval", href: "/admin/photo-approval", icon: Camera },
      { label: "Documents", href: "/admin/documents", icon: FileStack },
      { label: "Horoscope Generator", href: "/admin/horoscope-generator", icon: Sparkles },
      { label: "Horoscope Template", href: "/admin/horoscope-template", icon: Palette },
    ],
  },
  {
    label: "Revenue",
    items: [
      { label: "Subscriptions", href: "/admin/subscriptions", icon: CreditCard },
      { label: "Payments", href: "/admin/payments", icon: Wallet },
      { label: "Plans", href: "/admin/plans", icon: Layers },
    ],
  },
  {
    label: "Master Data",
    items: [
      { label: "Community", href: "/admin/masters/communities", icon: Users2 },
      { label: "Education", href: "/admin/masters/education", icon: GraduationCap },
      { label: "Occupation", href: "/admin/masters/occupation", icon: Briefcase },
      { label: "Locations", href: "/admin/masters/locations", icon: MapPin },
    ],
  },
  {
    label: "Engagement",
    items: [
      { label: "Success Stories", href: "/admin/success-stories", icon: HeartHandshake },
      { label: "Reports", href: "/admin/reports", icon: BarChart3 },
      { label: "Notifications", href: "/admin/notifications", icon: BellRing },
      { label: "CMS", href: "/admin/cms", icon: Newspaper },
      { label: "Advertisement Management", href: "/admin/advertisements", icon: Megaphone },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Settings", href: "/admin/settings", icon: Settings },
      {
        label: "Community Admin Management",
        href: "/admin/community-admins",
        icon: UserCog,
        requiresRole: "super_admin",
      },
      { label: "Roles & Permissions", href: "/admin/roles", icon: ShieldCheck },
      { label: "Audit Logs", href: "/admin/audit-logs", icon: History },
      { label: "Support Tickets", href: "/admin/support-tickets", icon: LifeBuoy },
    ],
  },
];

/** The eight top-level entries shown in the sidebar, in the dashboard design's order. */
export const PRIMARY_NAV: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: Home },
  { label: "Members", href: "/admin/users", icon: UserRound },
  { label: "Approvals", href: "/admin/approvals", icon: ClipboardCheck },
  { label: "Profile Management", href: "/admin/brides", icon: Users2 },
  { label: "Payments", href: "/admin/payments", icon: CreditCard },
  { label: "Reports", href: "/admin/reports", icon: BarChart3 },
  { label: "Content", href: "/admin/cms", icon: FileText },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

const PRIMARY_HREFS = new Set(PRIMARY_NAV.map((item) => item.href));

/** Everything from NAV_GROUPS that isn't already a primary entry - shown under "More". */
export const SECONDARY_NAV: NavItem[] = NAV_GROUPS.flatMap((group) => group.items).filter(
  (item) => !PRIMARY_HREFS.has(item.href),
);

export const ALL_NAV_ITEMS: NavItem[] = [...PRIMARY_NAV, ...SECONDARY_NAV];

export function findNavItem(pathname: string): NavItem | undefined {
  const exact = ALL_NAV_ITEMS.find((item) => item.href === pathname);
  if (exact) return exact;
  return ALL_NAV_ITEMS.filter((item) => pathname.startsWith(item.href) && item.href !== "/admin").sort(
    (a, b) => b.href.length - a.href.length,
  )[0];
}
