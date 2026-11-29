"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Camera } from "lucide-react";

import { getDashboardStats } from "@/lib/api/discovery";
import { mediaVariant } from "@/lib/media/url";
import { useAuthStore } from "@/lib/stores/auth-store";
import { selectUnreadTotal, useChatStore } from "@/lib/stores/chat-store";
import { useMemberNavStore } from "@/lib/stores/member-nav-store";
import { cn } from "@/lib/utils";
import { MOBILE_ITEMS, SIDEBAR_ACCOUNT_ITEMS, SIDEBAR_MAIN_ITEMS, isNavItemActive, type MemberNavItem, type NavBadgeKey } from "./nav-items";

type BadgeCounts = Record<NavBadgeKey, number>;

function NavLink({ item, pathname, count, expanded }: { item: MemberNavItem; pathname: string | null; count: number; expanded: boolean }) {
  const active = isNavItemActive(pathname, item.href);
  const badge = count > 99 ? "99+" : String(count);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      aria-label={expanded ? undefined : count > 0 ? `${item.label}, ${count} new` : item.label}
      title={expanded ? undefined : item.label}
      className={cn(
        "relative flex items-center rounded-xl text-[14px] transition-colors",
        expanded ? "gap-3.5 px-4 py-[6px]" : "h-10 justify-center",
        active
          ? "bg-gradient-to-r from-wed-fuchsia to-wed-pink font-semibold text-white shadow-[0_8px_18px_-10px_rgb(121_24_56_/_0.8)]"
          : "text-member-ink hover:bg-wed-blush hover:text-wed-mulberry",
      )}
    >
      <item.icon className={cn("h-[19px] w-[19px] shrink-0", active ? "text-white" : "text-member-ink/80")} strokeWidth={1.6} />
      {expanded && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
      {count > 0 &&
        (expanded ? (
          <span
            className={cn(
              "flex h-[22px] min-w-[26px] shrink-0 items-center justify-center rounded-full px-1.5 text-[11.5px] font-semibold tabular-nums",
              active ? "bg-white/25 text-white" : "bg-wed-petal text-wed-fuchsia",
            )}
            aria-label={`${count} new`}
          >
            {badge}
          </span>
        ) : (
          <span
            aria-hidden="true"
            className="absolute right-1 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-wed-fuchsia px-1 text-[10px] font-semibold tabular-nums text-white ring-2 ring-wed-ivory"
          >
            {badge}
          </span>
        ))}
    </Link>
  );
}

/** Thin leaf sprig, line art only, at the foot of the sidebar. */
function LeafSprig({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 150" fill="none" aria-hidden="true" className={className}>
      <g stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 148C22 112 42 78 74 46c10-10 20-18 32-26" />
        <path d="M24 118c-12-6-18-18-16-32 12 4 20 16 16 32Z" />
        <path d="M34 100c10 4 24 0 30-12-12-6-26-2-30 12Z" />
        <path d="M46 82c-10-8-12-22-6-34 10 8 12 22 6 34Z" />
        <path d="M58 66c10 2 24-4 28-16-12-4-24 2-28 16Z" />
        <path d="M72 50c-6-10-4-22 4-32 6 10 4 22-4 32Z" />
        <path d="M86 38c8 0 18-6 20-16-10-2-18 6-20 16Z" />
      </g>
    </svg>
  );
}

/**
 * Who is signed in: photo, name, profile code and how complete the profile
 * is. All of it is the member's own profile from the auth store (loaded from
 * GET /profiles/me); the percentage is computed on the server.
 */
function SidebarProfileCard({ expanded }: { expanded: boolean }) {
  const profile = useAuthStore((state) => state.profile);
  const user = useAuthStore((state) => state.user);
  const name = profile?.name ?? user?.full_name ?? user?.email ?? "Member";
  const photo = mediaVariant(profile?.profile_picture_url ?? profile?.selfie_url ?? null, "sm");
  const completion = Math.max(0, Math.min(100, profile?.completion_percent ?? 0));

  if (!expanded) {
    return (
      <Link
        href="/dashboard/my-profile"
        title={profile ? `${name} · profile ${completion}% complete` : name}
        aria-label={`${name}, open your profile`}
        className="mx-auto mt-3 block shrink-0 rounded-full p-[3px] ring-2 ring-wed-petal transition hover:ring-wed-rose"
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" className="h-10 w-10 rounded-full object-cover object-[center_22%]" />
        ) : (
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-wed-blush font-heading text-[16px] text-wed-mulberry/50">
            {name.trim().charAt(0).toUpperCase() || "?"}
          </span>
        )}
      </Link>
    );
  }

  return (
    <div className="member-card mx-3.5 mt-3 shrink-0 p-3">
      <div className="flex items-center gap-3">
        <span className="relative shrink-0">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt={name} className="h-[52px] w-[52px] rounded-full object-cover object-[center_22%] ring-2 ring-white" />
          ) : (
            <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-wed-blush font-heading text-[20px] text-wed-mulberry/50">
              {name.trim().charAt(0).toUpperCase() || "?"}
            </span>
          )}
          <Link
            href="/dashboard/my-profile"
            aria-label="Change profile photo"
            className="absolute -bottom-0.5 -right-1 flex h-[22px] w-[22px] items-center justify-center rounded-full border border-member-line bg-white text-wed-fuchsia shadow-sm hover:bg-wed-blush"
          >
            <Camera className="h-3 w-3" strokeWidth={1.8} />
          </Link>
        </span>
        <div className="min-w-0">
          <p className="truncate font-heading text-[16px] font-semibold leading-tight text-wed-mulberry">{name}</p>
          {profile?.profile_code && <p className="mt-0.5 truncate text-[12px] text-member-muted">{profile.profile_code}</p>}
        </div>
      </div>

      {profile && (
        <>
          <div className="mt-3 flex items-center gap-2.5">
            <div
              className="h-[7px] flex-1 overflow-hidden rounded-full bg-wed-blush"
              role="progressbar"
              aria-valuenow={completion}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Profile completion"
            >
              <div className="h-full rounded-full bg-gradient-to-r from-wed-fuchsia to-wed-pink transition-[width] duration-700" style={{ width: `${completion}%` }} />
            </div>
            <span className="text-[12px] font-semibold tabular-nums text-wed-fuchsia">{completion}%</span>
          </div>
          <Link href="/dashboard/my-profile" className="mt-1.5 inline-block text-[12px] text-member-ink hover:text-wed-fuchsia hover:underline">
            {completion >= 100 ? "View Your Profile" : "Complete Your Profile"}
          </Link>
        </>
      )}
    </div>
  );
}

/**
 * Member sidebar (desktop). Minimised to an icon rail by default; the menu
 * button in the top bar opens the full menu (see member-nav-store).
 * Full menu: the signed-in member's card, the main
 * destinations, the "My Account" group, then the leaf sprig. The Matches badge is the week's new matches
 * (GET /profiles/me/dashboard-stats) and the Messages badge is unread chats.
 */
export function DashboardSideNav() {
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const unreadMessages = useChatStore(selectUnreadTotal);
  const expanded = useMemberNavStore((state) => state.expanded);
  const hydrateNav = useMemberNavStore((state) => state.hydrate);
  const [newMatches, setNewMatches] = useState(0);

  useEffect(() => {
    hydrateNav();
  }, [hydrateNav]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getDashboardStats()
      .then((stats) => {
        if (!cancelled) setNewMatches(stats.new_matches);
      })
      .catch(() => {
        // Best-effort badge: a failed call just leaves it hidden.
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const counts: BadgeCounts = { newMatches, unreadMessages };
  const countFor = (item: MemberNavItem) => (item.badge ? counts[item.badge] : 0);

  return (
    <aside
      className={cn(
        "no-print no-scrollbar sticky top-16 hidden h-[calc(var(--member-vh)-4rem)] shrink-0 flex-col overflow-y-auto overflow-x-hidden border-r border-member-line bg-gradient-to-b from-wed-ivory via-wed-ivory to-wed-blush/70 transition-[width] duration-200 lg:flex",
        expanded ? "w-[228px]" : "w-[68px]",
      )}
    >
      <SidebarProfileCard expanded={expanded} />

      <nav className={cn("flex shrink-0 flex-col gap-0.5 pb-2 pt-3", expanded ? "px-3.5" : "px-2.5")} aria-label="Member navigation">
        {SIDEBAR_MAIN_ITEMS.map((item) => (
          <NavLink key={item.href} item={item} pathname={pathname} count={countFor(item)} expanded={expanded} />
        ))}
        {expanded ? (
          <p className="px-4 pb-1 pt-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-member-muted">My Account</p>
        ) : (
          <div className="mx-2 my-2 h-px bg-member-line" role="separator" />
        )}
        {SIDEBAR_ACCOUNT_ITEMS.map((item) => (
          <NavLink key={item.href} item={item} pathname={pathname} count={countFor(item)} expanded={expanded} />
        ))}
      </nav>

      {/* Leaf artwork only, and only when the full menu is open. */}
      {expanded && (
        <div className="relative mt-auto h-28 shrink-0 overflow-hidden" aria-hidden="true">
          <LeafSprig className="pointer-events-none absolute -right-4 bottom-0 h-40 w-auto -scale-x-100 text-wed-rose/60" />
        </div>
      )}
    </aside>
  );
}

/** Bottom tab bar on phones and tablets, where the sidebar is hidden. */
export function MobileBottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Member navigation"
      className="no-print fixed inset-x-0 bottom-0 z-40 flex border-t border-member-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      {MOBILE_ITEMS.map((item) => {
        const active = isNavItemActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[10.5px]",
              active ? "font-semibold text-wed-fuchsia" : "text-member-muted",
            )}
          >
            <span className={cn("flex h-7 w-12 items-center justify-center rounded-full", active && "bg-wed-blush")}>
              <item.icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
            </span>
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
