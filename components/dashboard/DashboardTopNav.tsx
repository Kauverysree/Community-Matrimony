"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Heart, MessageCircle, Settings, Wallet } from "lucide-react";

import { logout as logoutRequest } from "@/lib/api/auth";
import { useAuthStore } from "@/lib/stores/auth-store";
import { isBridePreviewUser, DEMO_BRIDE_PROFILE } from "@/lib/demo/bride-profile";
import { MOCK_NOTIFICATIONS, MOCK_MESSAGES } from "@/lib/demo/dashboard-mock";
import { Avatar } from "@/components/ui/avatar";
import { ComingSoon } from "./ComingSoon";

const ICON_BUTTON =
  "relative flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-wed-blush hover:text-wed-flamingo";

export function DashboardTopNav() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const clearSession = useAuthStore((state) => state.clearSession);

  const name = isBridePreviewUser(user) ? DEMO_BRIDE_PROFILE.name : (user?.email ?? "Member");
  const unreadNotifications = MOCK_NOTIFICATIONS.filter((n) => n.unread).length;
  const unreadMessages = MOCK_MESSAGES.reduce((sum, m) => sum + m.unread, 0);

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
    <header className="sticky top-0 z-40 border-b border-wed-rose/15 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/dashboard" className="flex shrink-0 items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-wed-blush text-wed-flamingo">
            <Heart className="h-4 w-4" />
          </span>
          <span className="hidden text-sm font-semibold text-wed-mulberry sm:inline">Community Matrimony</span>
        </Link>

        <div className="flex flex-1 items-center justify-end gap-1 sm:gap-1.5">
          <ComingSoon
            align="right"
            triggerClassName="hidden px-2 text-sm font-medium text-zinc-600 hover:text-wed-flamingo xl:inline-block"
          >
            Switch Profile
          </ComingSoon>

          <Link
            href="/dashboard/membership"
            className="hidden rounded-lg bg-wed-flamingo px-3.5 py-2 text-sm font-medium text-white hover:bg-wed-raspberry sm:inline-block"
          >
            Upgrade
          </Link>

          <ComingSoon align="right" triggerClassName={ICON_BUTTON}>
            <Wallet className="h-[18px] w-[18px]" />
          </ComingSoon>

          <Link href="/dashboard/messages" className={ICON_BUTTON}>
            <MessageCircle className="h-[18px] w-[18px]" />
            {unreadMessages > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-wed-flamingo px-1 text-[10px] font-semibold text-white">
                {unreadMessages}
              </span>
            )}
          </Link>

          <Link href="/dashboard/notifications" className={ICON_BUTTON}>
            <Bell className="h-[18px] w-[18px]" />
            {unreadNotifications > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-wed-flamingo px-1 text-[10px] font-semibold text-white">
                {unreadNotifications}
              </span>
            )}
          </Link>

          <details className="group relative ml-1">
            <summary className="list-none cursor-pointer select-none [&::-webkit-details-marker]:hidden">
              <Avatar alt={name} size={32} />
            </summary>
            <div className="absolute right-0 z-20 mt-2 w-48 rounded-lg border border-wed-rose/20 bg-white p-2 text-sm shadow-sm">
              <p className="truncate px-2 py-1 text-xs text-zinc-500">{name}</p>
              <Link
                href="/dashboard/my-profile"
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-zinc-700 hover:bg-wed-blush hover:text-wed-flamingo"
              >
                <Settings className="h-4 w-4" /> Settings
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-wed-raspberry hover:bg-wed-blush"
              >
                Logout
              </button>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
