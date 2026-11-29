"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Heart, LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { cn } from "@/lib/utils";
import { PRIMARY_NAV, SECONDARY_NAV, type NavItem } from "@/lib/admin/nav-config";
import { useAdminUIStore } from "@/lib/stores/admin-ui-store";
import { useAdminLogout } from "@/lib/admin/use-admin-logout";
import { useAuthStore } from "@/lib/stores/auth-store";
import { LeafCorner } from "@/components/decor/wedding/LeafCorner";

// Stable reference for the "no roles yet" case - a `?? []` fallback inline in
// the selector would allocate a new array on every store read, and Zustand's
// useSyncExternalStore requires getSnapshot to return a referentially stable
// value when nothing changed, or React throws "getSnapshot should be cached".
const NO_ROLES: string[] = [];

function isItemActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === href : pathname.startsWith(href);
}

function NavLink({
  item,
  active,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition-colors",
        active
          ? "bg-wed-blush text-wed-fuchsia"
          : "text-zinc-600 hover:bg-wed-blush/60 hover:text-wed-fuchsia dark:text-zinc-300",
        collapsed && "justify-center px-0",
      )}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
      {!collapsed && <span className="truncate">{item.label}</span>}
      {!collapsed && item.badge && (
        <span
          className={cn(
            "ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
            active ? "bg-wed-fuchsia/15 text-wed-fuchsia" : "bg-wed-blush text-wed-raspberry",
          )}
        >
          {item.badge}
        </span>
      )}
    </Link>
  );
}

function NavLinks({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const roles = useAuthStore((state) => state.user?.roles ?? NO_ROLES);
  const visible = (items: NavItem[]) => items.filter((item) => !item.requiresRole || roles.includes(item.requiresRole));

  const primary = visible(PRIMARY_NAV);
  const secondary = visible(SECONDARY_NAV);
  // Keep "More" open when the current page lives inside it.
  const secondaryActive = secondary.some((item) => isItemActive(pathname, item.href));

  return (
    <nav className="no-scrollbar relative z-10 flex-1 overflow-y-auto px-3 pb-4 pt-3">
      <div className="flex flex-col gap-1">
        {primary.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            active={isItemActive(pathname, item.href)}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        ))}
      </div>

      {secondary.length > 0 && !collapsed && (
        <details className="group/more mt-3" open={secondaryActive || undefined}>
          <summary className="flex cursor-pointer select-none items-center justify-between rounded-xl px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 hover:text-wed-fuchsia [&::-webkit-details-marker]:hidden">
            More
            <ChevronDown className="h-3.5 w-3.5 transition-transform group-open/more:rotate-180" />
          </summary>
          <div className="mt-1 flex flex-col gap-0.5">
            {secondary.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                active={isItemActive(pathname, item.href)}
                collapsed={false}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </details>
      )}
    </nav>
  );
}

export function AdminSidebarBrand({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle?: () => void;
}) {
  const roles = useAuthStore((state) => state.user?.roles ?? NO_ROLES);
  const consoleLabel = roles.includes("super_admin") ? "Superadmin Console" : "Admin Console";

  return (
    <div className={cn("relative z-10 flex h-16 shrink-0 items-center gap-2.5 px-4", collapsed && "justify-center px-0")}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-wed-fuchsia to-wed-pink shadow-lg shadow-wed-fuchsia/30">
        <Heart className="h-4.5 w-4.5 fill-white text-white" />
      </span>
      {!collapsed && (
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-[15px] leading-tight text-wed-mulberry dark:text-wed-rose">
            Community Matrimony
          </p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-wed-magenta/70">{consoleLabel}</p>
        </div>
      )}
      {onToggle && (
        <button
          onClick={onToggle}
          title={collapsed ? "Expand menu" : "Collapse menu"}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-wed-blush hover:text-wed-fuchsia"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}

export function AdminSidebar() {
  const collapsed = useAdminUIStore((s) => s.isSidebarCollapsed);
  const toggle = useAdminUIStore((s) => s.toggleSidebarCollapsed);
  const logout = useAdminLogout();

  return (
    <aside
      className={cn(
        "no-print sticky top-0 hidden h-screen shrink-0 flex-col overflow-hidden border-r border-wed-petal/70 bg-white transition-[width] duration-200 lg:flex dark:bg-admin-sidebar",
        collapsed ? "w-[76px]" : "w-64",
      )}
    >
      {/* Pink leaf in the bottom-left corner, behind the nav */}
      {!collapsed && <LeafCorner position="bl" className="w-44 opacity-80" />}

      <AdminSidebarBrand collapsed={collapsed} onToggle={toggle} />
      <NavLinks collapsed={collapsed} />
      <div className="relative z-10 shrink-0 p-3">
        <button
          onClick={logout}
          title={collapsed ? "Logout" : undefined}
          className={cn(
            "flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-zinc-600 transition-colors hover:bg-wed-blush/60 hover:text-wed-fuchsia",
            collapsed && "justify-center px-0",
          )}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
          {!collapsed && "Logout"}
        </button>
      </div>
    </aside>
  );
}

export { NavLinks };
