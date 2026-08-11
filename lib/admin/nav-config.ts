import type { LucideIcon } from "lucide-react";
import {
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
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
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
      { label: "Documents", href: "/admin/documents", icon: FileStack },
      { label: "Horoscope Generator", href: "/admin/horoscope-generator", icon: Sparkles },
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
      { label: "Community Admin Management", href: "/admin/community-admins", icon: UserCog },
      { label: "Roles & Permissions", href: "/admin/roles", icon: ShieldCheck },
      { label: "Audit Logs", href: "/admin/audit-logs", icon: History },
      { label: "Support Tickets", href: "/admin/support-tickets", icon: LifeBuoy },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

export function findNavItem(pathname: string): NavItem | undefined {
  const exact = ALL_NAV_ITEMS.find((item) => item.href === pathname);
  if (exact) return exact;
  return ALL_NAV_ITEMS.filter((item) => pathname.startsWith(item.href) && item.href !== "/admin").sort(
    (a, b) => b.href.length - a.href.length,
  )[0];
}
