"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, PanelLeftClose, PanelLeftOpen, LogOut } from "lucide-react";

import { cn } from "@/lib/utils";
import { NAV_GROUPS } from "@/lib/admin/nav-config";
import { useAdminUIStore } from "@/lib/stores/admin-ui-store";
import { useAdminLogout } from "@/lib/admin/use-admin-logout";

function NavLinks({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="no-scrollbar flex-1 overflow-y-auto px-3 pb-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className="mt-5 first:mt-2">
          {!collapsed && (
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-admin-sidebar-foreground/50">
              {group.label}
            </p>
          )}
          <div className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const isActive =
                item.href === "/admin" ? pathname === item.href : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-admin-primary text-white shadow-md shadow-admin-primary/25"
                      : "text-admin-sidebar-foreground hover:bg-admin-primary-light hover:text-admin-primary-dark",
                    collapsed && "justify-center px-0",
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {!collapsed && item.badge && (
                    <span
                      className={cn(
                        "ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                        isActive ? "bg-white/20" : "bg-admin-gold/20 text-admin-gold",
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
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
  return (
    <div className={cn("flex h-16 shrink-0 items-center gap-2.5 px-4", collapsed && "justify-center px-0")}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-admin-primary to-admin-gold shadow-lg shadow-admin-primary/30">
        <Heart className="h-4.5 w-4.5 fill-white text-white" />
      </span>
      {!collapsed && (
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-zinc-800 dark:text-zinc-50">Community Matrimony</p>
          <p className="text-[11px] text-admin-sidebar-foreground/70">Admin Console</p>
        </div>
      )}
      {onToggle && (
        <button
          onClick={onToggle}
          title={collapsed ? "Expand menu" : "Collapse menu"}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-admin-sidebar-foreground/60 hover:bg-admin-primary-light hover:text-admin-primary-dark"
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
        "no-print sticky top-0 hidden h-screen shrink-0 flex-col border-r border-admin-border bg-admin-sidebar text-admin-sidebar-foreground transition-[width] duration-200 lg:flex",
        collapsed ? "w-[76px]" : "w-64",
      )}
    >
      <AdminSidebarBrand collapsed={collapsed} onToggle={toggle} />
      <NavLinks collapsed={collapsed} />
      <div className="shrink-0 border-t border-admin-border p-3">
        <button
          onClick={logout}
          title={collapsed ? "Logout" : undefined}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-admin-sidebar-foreground hover:bg-admin-primary-light hover:text-admin-primary-dark",
            collapsed && "justify-center px-0",
          )}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          {!collapsed && "Logout"}
        </button>
      </div>
    </aside>
  );
}

export { NavLinks };
