"use client";

import Link from "next/link";
import { Menu, Search, Bell, ChevronDown, LogOut, Settings, UserCircle } from "lucide-react";

import { cn } from "@/lib/utils";
import { useAdminUIStore } from "@/lib/stores/admin-ui-store";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useLanguageStore } from "@/lib/stores/language-store";
import { getAdminRoleLabel } from "@/lib/admin/role-labels";
import { useAdminLogout } from "@/lib/admin/use-admin-logout";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

// Unread count shown on the bell. Notifications aren't wired to the admin
// header yet, so this is the design's placeholder until they are.
const UNREAD_NOTIFICATIONS = 3;

export function AdminHeader() {
  const openMobileSidebar = useAdminUIStore((s) => s.openMobileSidebar);
  const user = useAuthStore((s) => s.user);
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const logout = useAdminLogout();
  const roleLabel = getAdminRoleLabel(user?.roles ?? []);
  const handle = user?.email?.split("@")[0] ?? "admin";

  const iconButton =
    "flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-wed-blush/60 hover:text-wed-fuchsia dark:text-zinc-300";

  return (
    <header className="no-print sticky top-0 z-40 flex h-16 shrink-0 items-center gap-3 border-b border-wed-petal/70 bg-white/90 px-4 backdrop-blur-md sm:px-6 dark:bg-admin-surface/80">
      <button onClick={openMobileSidebar} className={cn(iconButton, "lg:hidden")} aria-label="Open menu">
        <Menu className="h-5 w-5" />
      </button>

      {/* Search - soft blush field with the ⌘K hint, as in the design */}
      <div className="hidden w-full max-w-sm items-center rounded-xl bg-wed-blush/70 px-3.5 md:flex dark:bg-admin-surface-2">
        <Search className="h-4 w-4 text-wed-fuchsia" />
        <input
          type="search"
          placeholder="Search profiles, payments, tickets…"
          className="h-10 w-full bg-transparent px-2.5 text-[13px] text-zinc-700 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-200"
        />
        <kbd className="hidden rounded-md bg-white px-1.5 py-0.5 text-[10px] font-medium text-zinc-400 shadow-sm lg:block">
          ⌘K
        </kbd>
      </div>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <button className={cn(iconButton, "md:hidden")} aria-label="Search">
          <Search className="h-4.5 w-4.5" />
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger>
            <button className={cn(iconButton, "relative")} aria-label="Notifications">
              <Bell className="h-[18px] w-[18px]" />
              {UNREAD_NOTIFICATIONS > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-admin-surface">
                  {UNREAD_NOTIFICATIONS}
                </span>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-96">
            <DropdownMenuLabel>Notifications</DropdownMenuLabel>
            <p className="px-2.5 py-6 text-center text-sm text-zinc-400">You&apos;re all caught up.</p>
            <DropdownMenuSeparator />
            <Link
              href="/admin/notifications"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-zinc-700 transition-colors hover:bg-wed-blush/60 dark:text-zinc-200"
            >
              View all notifications
            </Link>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Language pill: EN ▾ / த ▾ */}
        <button
          type="button"
          onClick={() => setLanguage(language === "en" ? "ta" : "en")}
          aria-label={language === "en" ? "Language: English. Switch to Tamil" : "Language: Tamil. Switch to English"}
          className="hidden h-9 items-center gap-1.5 rounded-lg border border-wed-petal bg-white px-3 text-[13px] font-semibold text-zinc-700 transition-colors hover:bg-wed-blush/60 sm:flex dark:border-admin-border dark:bg-admin-surface dark:text-zinc-200"
        >
          {language === "en" ? "EN" : "த"}
          <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
        </button>

        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger>
            <button className="flex items-center gap-2.5 rounded-xl py-1 pl-1 pr-2 transition-colors hover:bg-wed-blush/60">
              <Avatar alt={user?.email ?? "Admin"} fallback="AD" size={34} />
              <span className="hidden text-left sm:block">
                <span className="block text-[13px] font-semibold leading-tight text-zinc-800 dark:text-zinc-100">
                  {roleLabel}
                </span>
                <span className="block truncate text-[11px] leading-tight text-zinc-400" style={{ maxWidth: 140 }}>
                  {handle}
                </span>
              </span>
              <ChevronDown className="hidden h-3.5 w-3.5 text-zinc-400 sm:block" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuItem>
              <UserCircle className="h-4 w-4" /> Profile
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings className="h-4 w-4" /> Account Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={logout}
              className={cn("text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10")}
            >
              <LogOut className="h-4 w-4" /> Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

export function HeaderBadgeDot() {
  return <Badge variant="danger">•</Badge>;
}
