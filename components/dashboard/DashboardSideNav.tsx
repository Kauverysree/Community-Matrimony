"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  Camera,
  Compass,
  Eye,
  Gem,
  Heart,
  HelpCircle,
  Home,
  LogOut,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  User,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { logout as logoutRequest } from "@/lib/api/auth";
import { useAuthStore } from "@/lib/stores/auth-store";

const MENU_ITEMS = [
  { label: "Matches", href: "/dashboard/matches", icon: Heart },
  { label: "Interests", href: "/dashboard/interests", icon: Star },
  { label: "Messages", href: "/dashboard/messages", icon: MessageCircle },
  { label: "Search", href: "/dashboard/search", icon: Search },
  { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
  { label: "Profile Activity", href: "/dashboard/profile-activity", icon: Eye },
  { label: "Photo & Horoscope", href: "/dashboard/photos-horoscope", icon: Camera },
  { label: "My Profile", href: "/dashboard/my-profile", icon: User },
  { label: "Membership", href: "/dashboard/membership", icon: Shield },
  { label: "Success Stories", href: "/dashboard/success-stories", icon: Trophy },
  { label: "Wedding Services", href: "/dashboard/wedding-services", icon: Sparkles },
  { label: "Additional Services", href: "/dashboard/additional-services", icon: Gem },
  { label: "Safety & Trust", href: "/dashboard/safety-trust", icon: ShieldCheck },
  { label: "Help & Support", href: "/dashboard/help-support", icon: HelpCircle },
  { label: "Community", href: "/dashboard/community", icon: Compass },
  { label: "Company", href: "/dashboard/company", icon: Building2 },
  { label: "Legal", href: "/dashboard/legal", icon: Scale },
];

export function DashboardSideNav() {
  const router = useRouter();
  const pathname = usePathname();
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const clearSession = useAuthStore((state) => state.clearSession);
  const [collapsed, setCollapsed] = useState(true);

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
    <aside
      className={cn(
        "no-print sticky top-0 hidden h-screen shrink-0 flex-col border-r border-wed-rose/15 bg-white transition-[width] duration-200 lg:flex",
        collapsed ? "w-[76px]" : "w-64",
      )}
    >
      <div className={cn("flex h-14 shrink-0 items-center gap-2.5 border-b border-wed-rose/10 px-4", collapsed && "justify-center px-0")}>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-wed-blush text-wed-flamingo">
          <Heart className="h-4 w-4" />
        </span>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-wed-mulberry">Community Matrimony</p>
            <p className="text-xs text-zinc-400">Member Dashboard</p>
          </div>
        )}
        <button
          onClick={() => setCollapsed((c) => !c)}
          title={collapsed ? "Expand menu" : "Collapse menu"}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-wed-blush hover:text-wed-flamingo"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      <nav className="no-scrollbar flex-1 overflow-y-auto px-3 py-3">
        <Link
          href="/dashboard"
          title={collapsed ? "Home" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
            pathname === "/dashboard" ? "bg-wed-blush text-wed-flamingo" : "text-zinc-600 hover:bg-wed-blush hover:text-wed-flamingo",
            collapsed && "justify-center px-0",
          )}
        >
          <Home className="h-[18px] w-[18px] shrink-0" /> {!collapsed && "Home"}
        </Link>
        <div className="mt-0.5 flex flex-col gap-0.5">
          {MENU_ITEMS.map((item) => {
            const active = pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors",
                  active ? "bg-wed-blush text-wed-flamingo" : "text-zinc-600 hover:bg-wed-blush hover:text-wed-flamingo",
                  collapsed && "justify-center px-0",
                )}
              >
                <item.icon className="h-[18px] w-[18px] shrink-0" /> {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="shrink-0 border-t border-wed-rose/10 p-3">
        <button
          onClick={handleLogout}
          title={collapsed ? "Logout" : undefined}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-wed-raspberry hover:bg-wed-blush",
            collapsed && "justify-center px-0",
          )}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" /> {!collapsed && "Logout"}
        </button>
      </div>
    </aside>
  );
}
