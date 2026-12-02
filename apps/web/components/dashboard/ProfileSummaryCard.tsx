"use client";

import Link from "next/link";
import { BadgeCheck, CircleQuestionMark, Crown, LogOut, Settings, SlidersHorizontal, UserPen, IdCard } from "lucide-react";

import type { ApiProfile } from "@/lib/api/profiles";
import { mediaVariant } from "@/lib/media/url";
import { cn } from "@/lib/utils";

const LINK = "flex items-center gap-3 border-b border-member-line py-3.5 text-[14px] text-member-ink transition-colors last:border-b-0 hover:text-wed-fuchsia";

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function MemberAvatar({ name, photo, className }: { name: string; photo: string | null; className?: string }) {
  return photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photo} alt={name} className={cn("rounded-full object-cover", className)} />
  ) : (
    <span className={cn("flex items-center justify-center rounded-full bg-wed-blush font-semibold text-wed-mulberry", className)}>{initialsOf(name)}</span>
  );
}

/**
 * The signed-in member's own card: photo, name, profile id, plan, an upgrade
 * prompt for free members, and the account shortcuts. Shown as the left
 * column on Home and inside the avatar menu in the top bar.
 */
export function ProfileSummaryCard({
  profile,
  fallbackName,
  plan,
  onLogout,
  className,
}: {
  profile: ApiProfile | null;
  fallbackName: string;
  /** Plan label from revenue-service; null while loading. */
  plan: string | null;
  onLogout?: () => void;
  className?: string;
}) {
  const name = profile?.name ?? fallbackName;
  const photo = mediaVariant(profile?.profile_picture_url ?? profile?.selfie_url ?? null, "sm");
  const isFree = plan !== null && plan.toLowerCase().startsWith("free");

  return (
    <div className={cn("flex flex-col", className)}>
      <div className="flex flex-col items-center text-center">
        <MemberAvatar name={name} photo={photo} className="h-16 w-16 text-lg ring-4 ring-wed-blush" />
        <p className="mt-2 flex items-center gap-1 font-heading text-[20px] text-member-ink">
          {name}
          {profile?.is_selfie_verified && <BadgeCheck className="h-4 w-4 text-wed-fuchsia" />}
        </p>
        {profile?.profile_code && <p className="mt-1 text-[15px] font-semibold tracking-wide text-member-ink">{profile.profile_code}</p>}
        {plan && <p className="mt-1 text-[13px] text-member-muted">{plan}</p>}
      </div>

      {isFree && (
        <div className="mt-4 rounded-xl bg-gradient-to-br from-wed-blush to-white p-3.5">
          <p className="text-[12.5px] font-semibold leading-snug text-member-ink">Upgrade membership to call or message with matches</p>
          <Link
            href="/dashboard/membership"
            className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-full bg-wed-fuchsia px-4 text-[12px] font-semibold text-white transition hover:brightness-110"
          >
            <Crown className="h-3.5 w-3.5" /> Upgrade now
          </Link>
        </div>
      )}

      <nav className="mt-3 flex flex-col" aria-label="Account">
        <Link href="/dashboard/my-profile" className={LINK}>
          <UserPen className="h-[18px] w-[18px] text-member-muted" strokeWidth={1.6} /> Edit profile
        </Link>
        <Link href="/dashboard/my-profile" className={LINK}>
          <SlidersHorizontal className="h-[18px] w-[18px] text-member-muted" strokeWidth={1.6} /> Edit preferences
        </Link>
        {!profile?.is_selfie_verified && (
          <Link href="/dashboard/photos-horoscope" className={LINK}>
            <IdCard className="h-[18px] w-[18px] text-member-muted" strokeWidth={1.6} /> Verify your profile
          </Link>
        )}
        <Link href="/dashboard/settings" className={LINK}>
          <Settings className="h-[18px] w-[18px] text-member-muted" strokeWidth={1.6} /> Settings
        </Link>
        <Link href="/dashboard/help-support" className={LINK}>
          <CircleQuestionMark className="h-[18px] w-[18px] text-member-muted" strokeWidth={1.6} /> Support &amp; feedback
        </Link>
        {onLogout && (
          <button type="button" onClick={onLogout} className={cn(LINK, "text-left text-wed-raspberry")}>
            <LogOut className="h-[18px] w-[18px]" strokeWidth={1.6} /> Logout
          </button>
        )}
      </nav>
    </div>
  );
}
