"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";

import { logout as logoutRequest } from "@/lib/api/auth";
import { listConversations } from "@/lib/api/chat";
import { getUnreadNotificationCount } from "@/lib/api/notifications";
import { getMyProfile } from "@/lib/api/profiles";
import { getMySubscription } from "@/lib/api/revenue";
import { mediaVariant } from "@/lib/media/url";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useChatStore, selectUnreadTotal } from "@/lib/stores/chat-store";
import { cn } from "@/lib/utils";
import { BrandLogo } from "./BrandLogo";
import { membershipTierLabel } from "./MembershipWidget";
import { NotificationMenu } from "./NotificationMenu";
import { MemberAvatar, ProfileSummaryCard } from "./ProfileSummaryCard";
import { TOPBAR_ITEMS, isNavItemActive } from "./nav-items";

// How often the top nav polls for the unread badges while the user is
// elsewhere in the app - the chat page itself gets instant WS pushes, this
// is only for keeping the badge fresh without a live connection open.
const UNREAD_POLL_INTERVAL_MS = 30_000;

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-wed-fuchsia px-1 text-[9.5px] font-semibold text-white ring-2 ring-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

/**
 * Member top bar: logo, then icon + label links (Home, Matches, Interests,
 * Messages, Search), the notification bell menu and the avatar menu that
 * holds the member's own card. Below `lg` the links move to the bottom tab
 * bar (MobileBottomNav) and only the bell and avatar stay here.
 */
export function DashboardTopNav() {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const clearSession = useAuthStore((state) => state.clearSession);
  const profile = useAuthStore((state) => state.profile);
  const setProfile = useAuthStore((state) => state.setProfile);

  const name = profile?.name ?? user?.full_name ?? user?.email ?? "Member";
  const photo = mediaVariant(profile?.profile_picture_url ?? profile?.selfie_url ?? null, "sm");
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [currentPlan, setCurrentPlan] = useState<string | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const unreadMessages = useChatStore(selectUnreadTotal);
  const setConversations = useChatStore((s) => s.setConversations);

  useEffect(() => {
    if (!user || profile) return;
    let cancelled = false;
    getMyProfile()
      .then((p) => {
        if (!cancelled) setProfile(p);
      })
      .catch(() => {
        // Admins and logins without a profile row have none; the bar falls back to the user's name.
      });
    return () => {
      cancelled = true;
    };
  }, [user, profile, setProfile]);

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
      getUnreadNotificationCount()
        .then((count) => {
          if (!cancelled) setUnreadNotifications(count);
        })
        .catch(() => {
          // Best-effort badge.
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
    getMySubscription().then((subscription) => {
      if (!cancelled) setCurrentPlan(membershipTierLabel(subscription));
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Close the account menu on outside click and Escape (link clicks close it below).
  useEffect(() => {
    if (!accountOpen) return;
    function onDocClick(event: MouseEvent) {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) setAccountOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setAccountOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [accountOpen]);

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
    <header className="no-print sticky top-0 z-40 border-b border-member-line bg-white shadow-[0_2px_10px_-6px_rgb(100_22_48_/_0.18)]">
      <div className="flex h-[72px] w-full items-center gap-4 px-4 sm:px-6 lg:px-8 2xl:px-10">
        <BrandLogo />

        <nav className="ml-auto hidden items-center gap-1 lg:flex xl:gap-3" aria-label="Primary">
          {TOPBAR_ITEMS.map((item) => {
            const active = isNavItemActive(pathname, item.href);
            const badge = item.badge === "unreadMessages" ? unreadMessages : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-1.5 rounded-lg px-2 text-[14px] transition-colors hover:text-wed-fuchsia",
                  active ? "font-semibold text-wed-fuchsia" : "text-member-ink",
                )}
              >
                <span className="relative">
                  <item.icon className={cn("h-[19px] w-[19px]", active && "fill-wed-blush")} strokeWidth={1.6} />
                  <CountBadge count={badge} />
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 lg:ml-0">
          <NotificationMenu
            unread={unreadNotifications}
            active={isNavItemActive(pathname, "/dashboard/notifications")}
            onRead={() => setUnreadNotifications((n) => Math.max(0, n - 1))}
          />

          <div ref={accountRef} className="relative">
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              aria-expanded={accountOpen}
              aria-haspopup="dialog"
              aria-label="Account menu"
              className="flex items-center gap-1 rounded-full p-0.5"
            >
              <MemberAvatar name={name} photo={photo} className="h-11 w-11 text-[13px] ring-2 ring-wed-blush" />
              <ChevronDown className={cn("h-4 w-4 text-member-muted transition-transform", accountOpen && "rotate-180")} />
            </button>
            {accountOpen && (
              <div
                role="dialog"
                aria-label="Your account"
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest("a")) setAccountOpen(false);
                }}
                className="member-card absolute right-0 top-14 z-50 max-h-[calc(var(--member-vh)-96px)] w-[300px] overflow-y-auto p-5">
                <ProfileSummaryCard profile={profile} fallbackName={name} plan={currentPlan} onLogout={handleLogout} />
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
