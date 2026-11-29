"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  Camera,
  ChevronRight,
  Compass,
  Crown,
  Eye,
  Gem,
  HelpCircle,
  LogOut,
  Scale,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  type LucideIcon,
} from "lucide-react";

import { logout as logoutRequest } from "@/lib/api/auth";
import { useAuthStore } from "@/lib/stores/auth-store";
import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";

interface SettingsLink {
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
}

// Navigation only: every entry opens an existing member page.
const GROUPS: { title: string; links: SettingsLink[] }[] = [
  {
    title: "Your account",
    links: [
      { label: "My Profile", description: "Personal, family and partner-preference details", href: "/dashboard/my-profile", icon: User },
      { label: "Photo & Horoscope", description: "Photos, selfie verification and horoscope", href: "/dashboard/photos-horoscope", icon: Camera },
      { label: "Profile Activity", description: "Who viewed you and what you viewed", href: "/dashboard/profile-activity", icon: Eye },
      { label: "Membership", description: "Your plan, payments and upgrades", href: "/dashboard/membership", icon: Crown },
      { label: "Notifications", description: "Alerts about interests, messages and approvals", href: "/dashboard/notifications", icon: Bell },
    ],
  },
  {
    title: "Help and safety",
    links: [
      { label: "Help & Support", description: "Questions, contact and FAQ", href: "/dashboard/help-support", icon: HelpCircle },
      { label: "Safety & Trust", description: "Staying safe while you search", href: "/dashboard/safety-trust", icon: ShieldCheck },
    ],
  },
  {
    title: "More from Community Matrimony",
    links: [
      { label: "Success Stories", description: "Couples who met here", href: "/dashboard/success-stories", icon: Trophy },
      { label: "Wedding Services", description: "Services for the big day", href: "/dashboard/wedding-services", icon: Sparkles },
      { label: "Additional Services", description: "Extra help with your search", href: "/dashboard/additional-services", icon: Gem },
      { label: "Community", description: "Community information", href: "/dashboard/community", icon: Compass },
      { label: "Company", description: "About us", href: "/dashboard/company", icon: Building2 },
      { label: "Legal", description: "Privacy policy and terms", href: "/dashboard/legal", icon: Scale },
    ],
  },
];

export default function SettingsPage() {
  const router = useRouter();
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const clearSession = useAuthStore((state) => state.clearSession);

  async function handleLogout() {
    if (refreshToken) {
      try {
        await logoutRequest(refreshToken);
      } catch {
        // Best-effort: even if the server call fails, clear the local session.
      }
    }
    clearSession();
    router.push("/");
  }

  return (
    <>
      <ModuleHeader icon={Settings} title="Settings" description="Your account, help and everything else in one place." />

      {GROUPS.map((group) => (
        <section key={group.title}>
          <h2 className="mb-3 font-heading text-[20px] font-semibold text-member-ink">{group.title}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {group.links.map((link) => (
              <Link key={link.href} href={link.href} className="member-card group flex items-center gap-4 p-4 transition-shadow hover:shadow-[0_14px_34px_-18px_rgb(100_22_48_/_0.35)]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-wed-blush text-wed-fuchsia">
                  <link.icon className="h-5 w-5" strokeWidth={1.6} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-member-ink">{link.label}</span>
                  <span className="block truncate text-xs text-member-muted">{link.description}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-member-muted transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </section>
      ))}

      <div>
        <button type="button" onClick={handleLogout} className="member-pill-outline h-11 px-6 text-[14px] font-semibold">
          <LogOut className="h-[18px] w-[18px]" strokeWidth={1.7} /> Logout
        </button>
      </div>
    </>
  );
}
