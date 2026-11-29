"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Camera, Check, Clock, Eye, Mail, Pencil, Phone, ShieldCheck, type LucideIcon } from "lucide-react";

import coverArt from "@/app/assets/optimized/21.jpg";
import type { ApiProfile } from "@/lib/api/profiles";
import { mediaVariant } from "@/lib/media/url";
import { cn } from "@/lib/utils";
import { PROFILE_SECTIONS, type ProfileSectionKey } from "./profile-fields";

/** One of the three checks a member can pass: email, phone, selfie. */
export interface VerificationItem {
  key: "email" | "phone" | "selfie";
  label: string;
  icon: LucideIcon;
  /** "Verified", "Not verified", "Awaiting approval", ... */
  status: string;
  verified: boolean;
  /** Label + handler for the next step, when the member can take one. */
  action?: { label: string; onClick: () => void };
}

export const VERIFICATION_ICONS = { email: Mail, phone: Phone, selfie: ShieldCheck } as const;

// The file is rewritten in place on recapture, so the URL string does not
// change: without a version the browser keeps showing its cached copy.
function withCacheBust(url: string, version: string): string {
  if (url.startsWith("data:") || url.startsWith("blob:")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}`;
}

function StatusBadge({ status }: { status: ApiProfile["status"] }) {
  const approved = status === "approved";
  const rejected = status === "rejected";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium",
        approved ? "bg-emerald-50 text-emerald-700" : rejected ? "bg-rose-100 text-rose-700" : "bg-amber-50 text-amber-700",
      )}
    >
      {approved ? <BadgeCheck className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
      {approved ? "Approved" : rejected ? "Rejected" : "Pending Approval"}
    </span>
  );
}

export function ProfileAvatar({ profile, onEditPhoto }: { profile: ApiProfile; onEditPhoto: () => void }) {
  const raw = profile.selfie_url ? withCacheBust(profile.selfie_url, profile.updated_at) : profile.profile_picture_url;
  const src = mediaVariant(raw, "md");
  const pending = !!profile.selfie_url && profile.selfie_status !== "approved";

  return (
    <span className="relative block h-[108px] w-[108px] shrink-0 rounded-full bg-white p-1 shadow-[0_10px_28px_-14px_rgb(100_22_48_/_0.45)] ring-1 ring-wed-petal">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={profile.name} className="h-full w-full rounded-full object-cover object-[center_22%]" />
      ) : (
        <span className="flex h-full w-full items-center justify-center rounded-full bg-wed-blush font-heading text-[34px] text-wed-mulberry/45">
          {profile.name.trim().charAt(0).toUpperCase() || "?"}
        </span>
      )}
      {pending && (
        <span
          title={profile.selfie_status === "rejected" ? "Photo rejected. Please capture a new one." : "Photo awaiting admin approval"}
          className={cn(
            "absolute left-1 top-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-white",
            profile.selfie_status === "rejected" ? "bg-rose-600" : "bg-amber-500",
          )}
        >
          <Clock className="h-3.5 w-3.5" />
        </span>
      )}
      <button
        type="button"
        onClick={onEditPhoto}
        aria-label="Change profile photo"
        className="absolute -bottom-0.5 -right-0.5 flex h-9 w-9 items-center justify-center rounded-full border border-member-line bg-white text-wed-fuchsia shadow-[0_4px_12px_-4px_rgb(100_22_48_/_0.35)] transition-colors hover:bg-wed-blush"
      >
        <Camera className="h-[18px] w-[18px]" strokeWidth={1.7} />
      </button>
    </span>
  );
}

/**
 * Top-left card: photo, name, approval status, profile code, the three
 * verification checks and the two main actions, over the floral artwork.
 */
export function ProfileHero({
  profile,
  verifications,
  onEditProfile,
  onEditPhoto,
}: {
  profile: ApiProfile;
  verifications: VerificationItem[];
  onEditProfile: () => void;
  onEditPhoto: () => void;
}) {
  return (
    <section className="member-card relative h-full overflow-hidden">
      <Image src={coverArt} alt="" fill priority sizes="(min-width: 1280px) 900px, 100vw" placeholder="blur" className="object-cover object-[80%_center]" />
      {/* White wash so the text stays readable: near-solid when the card is stacked, fading to the artwork on wide screens. */}
      <div className="absolute inset-0 bg-gradient-to-r from-white/90 via-white/90 via-50% to-white/80 md:from-white md:via-white/95 md:to-white/35 lg:via-white/90 lg:via-45% lg:to-white/10" />

      <div className="relative z-10 flex h-full flex-col items-center gap-4 p-5 text-center md:flex-row md:items-center md:gap-6 md:px-7 md:text-left">
        <ProfileAvatar profile={profile} onEditPhoto={onEditPhoto} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 md:justify-start">
            <h1 className="font-heading text-[26px] font-semibold leading-tight text-wed-mulberry">{profile.name}</h1>
            <StatusBadge status={profile.status} />
          </div>
          <p className="mt-1 text-[13px] tracking-wide text-member-muted">{profile.profile_code}</p>

          <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 md:justify-start">
            {verifications.map((item) => (
              <li key={item.key} className="flex items-center gap-2.5 text-left">
                <item.icon className={cn("h-[22px] w-[22px] shrink-0", item.verified ? "text-wed-fuchsia" : "text-member-muted")} strokeWidth={1.5} />
                <span className="leading-tight">
                  <span className="block text-[11px] text-member-muted">{item.label}</span>
                  {item.verified || !item.action ? (
                    <span className={cn("block text-[13px] font-semibold", item.verified ? "text-emerald-700" : "text-member-ink")}>{item.status}</span>
                  ) : (
                    <button type="button" onClick={item.action.onClick} className="block text-[13px] font-semibold text-wed-fuchsia hover:underline">
                      {item.action.label}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-2.5 sm:w-auto sm:flex-row md:w-[200px] md:flex-col">
          <button type="button" onClick={onEditProfile} className="btn-brand-gradient inline-flex h-10 items-center justify-center gap-2.5 rounded-xl px-6 text-[14px] font-semibold">
            <Pencil className="h-4 w-4" strokeWidth={1.8} /> Edit Profile
          </button>
          <Link
            href={`/dashboard/profile/${profile.id}`}
            className="inline-flex h-10 items-center justify-center gap-2.5 rounded-xl border border-wed-petal bg-white px-6 text-[14px] font-semibold text-wed-mulberry transition-colors hover:bg-wed-blush/70"
          >
            <Eye className="h-4 w-4 text-wed-fuchsia" strokeWidth={1.8} /> View Public Profile
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Circular percentage, used for profile completeness and preference match. */
export function PercentRing({ percent, label }: { percent: number; label: string }) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="relative h-[100px] w-[100px] shrink-0" role="img" aria-label={`${label}: ${value}%`}>
      <svg viewBox="0 0 104 104" className="h-full w-full -rotate-90">
        <circle cx="52" cy="52" r={radius} fill="none" strokeWidth="8" className="stroke-wed-blush" />
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - value / 100)}
          className="stroke-wed-fuchsia transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-heading text-[23px] font-semibold text-wed-mulberry">{value}%</span>
    </div>
  );
}

/**
 * Top-right card. The percentage and the per-section ticks both come from the
 * server (ProfileResponse.completion_percent / completion_sections).
 */
export function ProfileCompletenessCard({ profile, onOpenSection }: { profile: ApiProfile; onOpenSection: (section: ProfileSectionKey) => void }) {
  const sections = profile.completion_sections ?? {};
  const firstIncomplete = PROFILE_SECTIONS.find((section) => !sections[section.key]);

  return (
    <section className="member-card flex h-full flex-col gap-3 p-4">
      <h2 className="font-heading text-[17px] font-semibold text-wed-mulberry">Profile Completeness</h2>
      <div className="flex flex-1 items-center gap-5">
        <PercentRing percent={profile.completion_percent ?? 0} label="Profile completeness" />
        <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
          {PROFILE_SECTIONS.map((section) => {
            const done = !!sections[section.key];
            return (
              <li key={section.key}>
                <button
                  type="button"
                  onClick={() => onOpenSection(section.key)}
                  className="group flex w-full items-center gap-2 text-left text-[12.5px] text-member-ink hover:text-wed-mulberry"
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                      done ? "border-emerald-600 bg-emerald-600 text-white" : "border-member-muted/60 bg-white",
                    )}
                    aria-hidden="true"
                  >
                    {done && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
                  </span>
                  <span className="truncate group-hover:underline">{section.title}</span>
                  <span className="sr-only">{done ? "complete" : "incomplete"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {firstIncomplete && (
        <button
          type="button"
          onClick={() => onOpenSection(firstIncomplete.key)}
          className="inline-flex items-center gap-1.5 self-end text-[13px] font-semibold text-wed-fuchsia hover:underline"
        >
          Complete Your Profile <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
        </button>
      )}
    </section>
  );
}
