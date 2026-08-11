"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, Bell, MessageSquare, ChevronDown, LogOut, Settings, UserCircle } from "lucide-react";

import { cn } from "@/lib/utils";
import { useAdminUIStore } from "@/lib/stores/admin-ui-store";
import { useAuthStore } from "@/lib/stores/auth-store";
import { findNavItem } from "@/lib/admin/nav-config";
import { useAdminLogout } from "@/lib/admin/use-admin-logout";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { LanguageToggle } from "@/components/layout/LanguageToggle";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

export function AdminHeader() {
  const openMobileSidebar = useAdminUIStore((s) => s.openMobileSidebar);
  const user = useAuthStore((s) => s.user);
  const logout = useAdminLogout();
  const pathname = usePathname();
  const activeNav = findNavItem(pathname);

  return (
    <header className="no-print sticky top-0 z-40 flex h-16 shrink-0 items-center gap-3 border-b border-admin-border bg-admin-surface/80 px-4 backdrop-blur-md sm:px-6">
      <button
        onClick={openMobileSidebar}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-admin-surface-2 lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div>
        <h1 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 sm:text-base">
          {activeNav?.label ?? "Dashboard"}
        </h1>
      </div>

      <div className="ml-2 hidden max-w-md flex-1 items-center rounded-lg border border-admin-border bg-admin-surface-2 px-3 md:flex">
        <Search className="h-4 w-4 text-zinc-400" />
        <input
          type="search"
          placeholder="Search profiles, payments, tickets…"
          className="h-9 w-full bg-transparent px-2 text-sm text-zinc-700 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-200"
        />
        <kbd className="hidden rounded border border-admin-border bg-admin-surface px-1.5 py-0.5 text-[10px] text-zinc-400 lg:block">
          ⌘K
        </kbd>
      </div>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <button
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-admin-surface-2 md:hidden"
          aria-label="Search"
        >
          <Search className="h-4.5 w-4.5" />
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger>
            <button className="relative flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-admin-surface-2 dark:text-zinc-300">
              <MessageSquare className="h-4.5 w-4.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-80">
            <DropdownMenuLabel>Messages</DropdownMenuLabel>
            <p className="px-2.5 py-6 text-center text-sm text-zinc-400">No messages yet.</p>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger>
            <button className="relative flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-admin-surface-2 dark:text-zinc-300">
              <Bell className="h-4.5 w-4.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-96">
            <DropdownMenuLabel>Notifications</DropdownMenuLabel>
            <p className="px-2.5 py-6 text-center text-sm text-zinc-400">You&apos;re all caught up.</p>
            <DropdownMenuSeparator />
            <Link
              href="/admin/notifications"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-zinc-700 transition-colors hover:bg-admin-surface-2 dark:text-zinc-200"
            >
              View all notifications
            </Link>
          </DropdownMenuContent>
        </DropdownMenu>

        <LanguageToggle />

        <ThemeToggle />

        <div className="mx-1 hidden h-6 w-px bg-admin-border sm:block" />

        <DropdownMenu>
          <DropdownMenuTrigger>
            <button className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 hover:bg-admin-surface-2">
              <Avatar alt={user?.email ?? "Admin"} fallback="AD" size={32} />
              <span className="hidden text-left sm:block">
                <span className="block text-sm font-medium text-zinc-800 dark:text-zinc-100">Super Admin</span>
                <span className="block truncate text-[11px] text-zinc-400" style={{ maxWidth: 140 }}>
                  {user?.email ?? "admin@communitymatrimony.com"}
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
              className={cn("text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10")}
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
