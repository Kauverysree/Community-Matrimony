"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Bell, Camera, ChevronDown, Crown, LogOut, Menu, MessageSquareText, Search, Settings, SlidersHorizontal, User } from "lucide-react";

import { logout as logoutRequest } from "@/lib/api/auth";
import { listConversations } from "@/lib/api/chat";
import { getUnreadNotificationCount } from "@/lib/api/notifications";
import { getMySubscription } from "@/lib/api/revenue";
import { mediaVariant } from "@/lib/media/url";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useChatStore, selectUnreadTotal } from "@/lib/stores/chat-store";
import { useMemberNavStore } from "@/lib/stores/member-nav-store";
import { cn } from "@/lib/utils";
import { BrandLogo } from "./BrandLogo";
import { membershipTierLabel } from "./MembershipWidget";
import { TOPBAR_ITEMS, isNavItemActive } from "./nav-items";

// How often the top nav polls for the unread badge while the user is
// elsewhere in the app - the chat page itself gets instant WS pushes, this
// is only for keeping the badge fresh without a live connection open.
const UNREAD_POLL_INTERVAL_MS = 30_000;

const ICON_BUTTON =
  "relative flex h-10 w-10 items-center justify-center rounded-full text-member-ink/80 transition-colors hover:bg-wed-blush hover:text-wed-fuchsia";

const MENU_LINK = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-member-ink hover:bg-wed-blush hover:text-wed-mulberry";

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-wed-fuchsia px-1 text-[10px] font-semibold text-white ring-2 ring-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

/**
 * Keyword search in the top bar. Submitting opens the Search page with the
 * keyword in the URL (the page reads its filters from the query string); the
 * sliders button opens the same page for the full filter form.
 */
function TopBarSearch() {
  const router = useRouter();
  const [keyword, setKeyword] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = keyword.trim();
    router.push(value ? `/dashboard/search?keyword=${encodeURIComponent(value)}` : "/dashboard/search");
  }

  return (
    <form onSubmit={submit} role="search" className="relative hidden min-w-0 max-w-[440px] flex-1 md:block">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-member-muted" strokeWidth={1.6} />
      <input
        type="search"
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        placeholder="Search by name or profession..."
        aria-label="Search members"
        className="h-10 w-full rounded-xl border border-member-line bg-white pl-11 pr-11 text-[14px] text-member-ink placeholder:text-member-muted/80 focus:border-wed-rose focus:outline-none focus:ring-2 focus:ring-wed-blush [&::-webkit-search-cancel-button]:hidden"
      />
      <Link
        href="/dashboard/search"
        aria-label="Search filters"
        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-member-ink/70 transition-colors hover:bg-wed-blush hover:text-wed-fuchsia"
      >
        <SlidersHorizontal className="h-[17px] w-[17px]" strokeWidth={1.6} />
      </Link>
    </form>
  );
}

export function DashboardTopNav() {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const clearSession = useAuthStore((state) => state.clearSession);

  const profile = useAuthStore((state) => state.profile);
  const name = profile?.name ?? user?.full_name ?? user?.email ?? "Member";
  const photo = mediaVariant(profile?.profile_picture_url ?? profile?.selfie_url ?? null, "sm");
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  // The member's plan as recorded by revenue-service; null until it has loaded.
  const [currentPlan, setCurrentPlan] = useState<string | null>(null);
  const unreadMessages = useChatStore(selectUnreadTotal);
  const setConversations = useChatStore((s) => s.setConversations);
  const sidebarExpanded = useMemberNavStore((state) => state.expanded);
  const toggleSidebar = useMemberNavStore((state) => state.toggle);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    function poll() {
      listConversations()
        .then((data) => {
          if (!cancelled) setConversations(data);
        })
        .catch(() => {
          // Best-effort badge - a failed poll just leaves the last known count.
        });
    }
    poll();
    const interval = setInterval(poll, UNREAD_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [user, setConversations]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    function poll() {
      getUnreadNotificationCount()
        .then((count) => {
          if (!cancelled) setUnreadNotifications(count);
        })
        .catch(() => {
          // Best-effort badge - a failed poll just leaves the last known count.
        });
    }
    poll();
    const interval = setInterval(poll, UNREAD_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getMySubscription().then((subscription) => {
      if (!cancelled) setCurrentPlan(membershipTierLabel(subscription));
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function handleLogout() {
    if (refreshToken) {
      try {
        await logoutRequest(refreshToken);
      } catch {
        // Best-effort: even if the server call fails, clear the local session.
      }
    }
    clearSession();
    // replace, not push, so Back does not return to the dashboard.
    router.replace("/");
  }

  return (
    <header className="no-print sticky top-0 z-40 h-16 border-b border-member-line bg-white/90 backdrop-blur">
      <div className="flex h-full items-center gap-3 pr-4 sm:pr-6">
        {/* When the full menu is open this block is as wide as the sidebar, so the logo sits above it. */}
        <div className={cn("flex h-full shrink-0 items-center gap-2 pl-4 lg:pl-3.5", sidebarExpanded ? "lg:w-[228px]" : "lg:pr-3")}>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarExpanded ? "Minimise menu" : "Open menu"}
            aria-expanded={sidebarExpanded}
            title={sidebarExpanded ? "Minimise menu" : "Open menu"}
            className={cn(ICON_BUTTON, "hidden shrink-0 lg:flex")}
          >
            <Menu className="h-5 w-5" strokeWidth={1.6} />
          </button>
          <BrandLogo />
        </div>

        <nav className="hidden items-center gap-1.5 lg:flex" aria-label="Primary">
          {TOPBAR_ITEMS.map((item) => {
            const active = isNavItemActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-2 rounded-xl px-4 text-[14px] transition-colors",
                  active ? "bg-wed-blush font-semibold text-wed-mulberry" : "text-member-ink hover:bg-wed-blush/60 hover:text-wed-mulberry",
                )}
              >
                <item.icon className={cn("h-[18px] w-[18px]", active && "text-wed-fuchsia")} strokeWidth={1.6} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <TopBarSearch />

        <div className="ml-auto flex shrink-0 items-center justify-end gap-1 sm:gap-2">
          {/* Current plan in small print, beside the Upgrade button. */}
          {currentPlan && (
            <p className="hidden text-right leading-tight sm:block" aria-label={`Current plan: ${currentPlan}`}>
              <span className="block text-[10px] uppercase tracking-[0.12em] text-member-muted">Current plan</span>
              <span className="block max-w-[120px] truncate text-[12px] font-semibold text-wed-mulberry">{currentPlan}</span>
            </p>
          )}
          <Link
            href="/dashboard/membership"
            aria-label="Upgrade membership"
            className="mr-1 inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-wed-fuchsia to-wed-pink px-3 text-[14px] font-semibold text-white shadow-[0_8px_20px_-12px_rgb(121_24_56_/_0.75)] transition hover:brightness-110 sm:px-5"
          >
            <Crown className="h-[18px] w-[18px]" strokeWidth={1.7} /> <span className="hidden sm:inline">Upgrade</span>
          </Link>

          <Link href="/dashboard/messages" className={ICON_BUTTON} aria-label="Messages">
            <MessageSquareText className="h-5 w-5" strokeWidth={1.6} />
            <Badge count={unreadMessages} />
          </Link>

          <Link href="/dashboard/notifications" className={ICON_BUTTON} aria-label="Notifications">
            <Bell className="h-5 w-5" strokeWidth={1.6} />
            <Badge count={unreadNotifications} />
          </Link>

          <details className="group relative ml-1">
            <summary className="flex cursor-pointer select-none list-none items-center gap-2 rounded-full p-0.5 [&::-webkit-details-marker]:hidden" aria-label="Account menu">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt={name} className="h-10 w-10 rounded-full object-cover" />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#9b867b] text-[13px] font-semibold tracking-wide text-white">
                  {initialsOf(name)}
                </span>
              )}
              <ChevronDown className="hidden h-4 w-4 text-member-ink/70 transition-transform group-open:rotate-180 sm:block" />
            </summary>
            <div className="member-card absolute right-0 z-20 mt-2 w-56 p-2 text-sm">
              <p className="truncate px-2.5 pb-1.5 pt-1 font-heading text-[15px] text-wed-mulberry">{name}</p>
              <Link href="/dashboard/my-profile" className={MENU_LINK}>
                <User className="h-4 w-4" strokeWidth={1.6} /> My Profile
              </Link>
              <Link href="/dashboard/photos-horoscope" className={MENU_LINK}>
                <Camera className="h-4 w-4" strokeWidth={1.6} /> Photo &amp; Horoscope
              </Link>
              <Link href="/dashboard/membership" className={MENU_LINK}>
                <Crown className="h-4 w-4" strokeWidth={1.6} /> Membership
              </Link>
              <Link href="/dashboard/settings" className={MENU_LINK}>
                <Settings className="h-4 w-4" strokeWidth={1.6} /> Settings
              </Link>
              <div className="my-1 h-px bg-member-line" />
              <button type="button" onClick={handleLogout} className={cn(MENU_LINK, "text-wed-raspberry")}>
                <LogOut className="h-4 w-4" strokeWidth={1.6} /> Logout
              </button>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
