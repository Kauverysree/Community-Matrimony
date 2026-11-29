"use client";

import Link from "next/link";
import { toast } from "sonner";
import {
  Activity,
  Calendar,
  Camera,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  GraduationCap,
  Heart,
  HeartHandshake,
  Landmark,
  Languages,
  MessageCircle,
  Pencil,
  Plus,
  Ruler,
  Scale,
  Share2,
  SlidersHorizontal,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { DashboardStats } from "@/lib/api/discovery";
import type { ApiProfile } from "@/lib/api/profiles";
import { cn } from "@/lib/utils";
import type { VerificationItem } from "./ProfileHero";
import { joinText, splitList, textOf, type ProfileSectionKey } from "./profile-fields";

const NOT_PROVIDED = "Not provided";

/** White card with the serif title row used by every block on the page. */
export function ProfileCard({
  icon: Icon,
  title,
  action,
  className,
  children,
}: {
  /** Left out where the title needs the whole row (narrow columns). */
  icon?: LucideIcon;
  title: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("member-card flex h-full min-w-0 flex-col p-4", className)}>
      <header className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-2 font-heading text-[16px] font-semibold text-wed-mulberry">
          {Icon && <Icon className="h-[18px] w-[18px] shrink-0 text-wed-fuchsia" strokeWidth={1.6} />}
          <span className="truncate">{title}</span>
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

export function EditLink({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={`Edit ${label}`} className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-wed-fuchsia hover:underline">
      <Pencil className="h-3.5 w-3.5" strokeWidth={1.8} /> Edit
    </button>
  );
}

function ViewAllLink({ href }: { href: string }) {
  return (
    <Link href={href} className="shrink-0 text-[13px] font-semibold text-wed-fuchsia hover:underline">
      View All
    </Link>
  );
}

function Value({ value, className }: { value: string | null; className?: string }) {
  return value ? (
    <span className={cn("font-semibold text-member-ink", className)}>{value}</span>
  ) : (
    <span className={cn("italic text-member-muted/70", className)}>{NOT_PROVIDED}</span>
  );
}

// ---------------------------------------------------------------------------
// Row 2: verification tiles + quick actions
// ---------------------------------------------------------------------------

export function VerificationTiles({ items }: { items: VerificationItem[] }) {
  return (
    <div className="grid h-full grid-cols-1 gap-4 sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.key} className="member-card flex items-center gap-3 px-4 py-3">
          <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", item.verified ? "bg-wed-blush text-wed-fuchsia" : "bg-member-bg text-member-muted")}>
            <item.icon className="h-[22px] w-[22px]" strokeWidth={1.5} />
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-[11.5px] text-member-muted">{item.label}</p>
            <p className={cn("text-[14px] font-semibold", item.verified ? "text-emerald-700" : "text-member-ink")}>{item.status}</p>
            {!item.verified && item.action && (
              <button type="button" onClick={item.action.onClick} className="mt-1 whitespace-nowrap text-[12px] font-semibold text-wed-fuchsia hover:underline">
                {item.action.label}
              </button>
            )}
          </div>
          {item.verified && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-label="Verified" />}
        </div>
      ))}
    </div>
  );
}

const QUICK_TILE =
  "flex min-h-[64px] flex-col items-center justify-center gap-1.5 rounded-xl bg-wed-blush/55 px-2 py-2.5 text-center text-[12px] font-medium text-member-ink transition-colors hover:bg-wed-blush hover:text-wed-mulberry";

export function QuickActionsCard({ profile, onEditProfile }: { profile: ApiProfile; onEditProfile: () => void }) {
  const publicPath = `/dashboard/profile/${profile.id}`;

  const share = async () => {
    const url = `${window.location.origin}${publicPath}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${profile.name} (${profile.profile_code})`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Profile link copied");
    } catch (error) {
      // The member closing the share sheet is not an error.
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("Could not share the profile link");
    }
  };

  const download = () => {
    if (profile.biodata_pdf_url) {
      window.open(profile.biodata_pdf_url, "_blank", "noopener,noreferrer");
      return;
    }
    window.print();
  };

  return (
    <ProfileCard icon={SlidersHorizontal} title="Quick Actions" className="no-print">
      <div className="grid flex-1 grid-cols-3 gap-3 sm:grid-cols-5">
        <button type="button" onClick={onEditProfile} className={QUICK_TILE}>
          <Pencil className="h-5 w-5 text-wed-fuchsia" strokeWidth={1.6} /> Edit Profile
        </button>
        <Link href="/dashboard/photos-horoscope" className={QUICK_TILE}>
          <Camera className="h-5 w-5 text-wed-fuchsia" strokeWidth={1.6} /> Add Photos
        </Link>
        <Link href={publicPath} className={QUICK_TILE}>
          <Eye className="h-5 w-5 text-wed-fuchsia" strokeWidth={1.6} /> Preview
        </Link>
        <button type="button" onClick={share} className={QUICK_TILE}>
          <Share2 className="h-5 w-5 text-wed-fuchsia" strokeWidth={1.6} /> Share Profile
        </button>
        <button type="button" onClick={download} className={QUICK_TILE}>
          <Download className="h-5 w-5 text-wed-fuchsia" strokeWidth={1.6} /> Download
        </button>
      </div>
    </ProfileCard>
  );
}

// ---------------------------------------------------------------------------
// Row 3: personal snapshot, about me, profile activity
// ---------------------------------------------------------------------------

function formatDate(value: string | null): string | null {
  const text = textOf(value);
  if (!text) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (!match) return text;
  // Built from the parts so the date never shifts with the viewer's time zone.
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function PersonalSnapshotCard({ profile, onEdit }: { profile: ApiProfile; onEdit: (section: ProfileSectionKey) => void }) {
  const tiles: { icon: LucideIcon; label: string; value: string | null }[] = [
    { icon: Calendar, label: "Date of Birth", value: formatDate(profile.date_of_birth) },
    { icon: Ruler, label: "Height", value: textOf(profile.height) },
    { icon: Scale, label: "Weight", value: textOf(profile.weight) },
    { icon: Heart, label: "Marital Status", value: textOf(profile.marital_status) },
    { icon: Languages, label: "Mother Tongue", value: textOf(profile.mother_tongue) },
    { icon: Landmark, label: "Religion", value: textOf(profile.religion) },
    { icon: Users, label: "Caste", value: textOf(profile.caste) },
    { icon: Users, label: "Sub Caste", value: textOf(profile.sub_caste) },
    { icon: Landmark, label: "Gothram", value: textOf(profile.gothram) },
  ];

  return (
    <ProfileCard icon={User} title="Personal Snapshot" action={<EditLink onClick={() => onEdit("personal")} label="personal details" />}>
      <dl className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="flex min-w-0 items-center gap-2 rounded-xl bg-wed-blush/45 px-2.5 py-2">
            <tile.icon className="h-[18px] w-[18px] shrink-0 text-wed-peony" strokeWidth={1.5} />
            <div className="min-w-0 leading-tight">
              <dt className="truncate text-[11px] text-member-muted">{tile.label}</dt>
              <dd className="break-words text-[13px]">
                <Value value={tile.value} />
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </ProfileCard>
  );
}

export function AboutMeCard({ profile, onEdit }: { profile: ApiProfile; onEdit: (section: ProfileSectionKey) => void }) {
  const about = textOf(profile.about_me);
  const hobbies = splitList(profile.hobbies);

  return (
    <ProfileCard icon={FileText} title="About Me" action={<EditLink onClick={() => onEdit("about")} label="about me" />}>
      {about ? (
        <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-member-ink">{about}</p>
      ) : (
        <p className="text-[13.5px] italic leading-relaxed text-member-muted/80">
          You have not written anything about yourself yet. A few lines here help families understand you better.
        </p>
      )}
      <ul className="mt-4 flex flex-wrap gap-2">
        {hobbies.map((hobby) => (
          <li key={hobby} className="rounded-full bg-wed-blush/70 px-3.5 py-1.5 text-[12px] text-member-ink">
            {hobby}
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={() => onEdit("about")}
            className="inline-flex items-center gap-1 rounded-full border border-member-line bg-white px-3.5 py-1.5 text-[12px] text-member-ink transition-colors hover:bg-wed-blush/60"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.8} /> {hobbies.length ? "Add More" : "Add Interests"}
          </button>
        </li>
      </ul>
    </ProfileCard>
  );
}

/**
 * Counts come from GET /profiles/me/dashboard-stats and the chat store. A row
 * is only shown for a number the backend really tracks.
 */
export function ProfileActivityCard({ stats, unreadMessages }: { stats: DashboardStats | null; unreadMessages: number }) {
  const pending = "…";
  const rows: { icon: LucideIcon; label: string; value: number | string; href: string }[] = [
    { icon: Eye, label: "Profile views this week", value: stats ? stats.profile_visitors_week : pending, href: "/dashboard/profile-activity" },
    { icon: Heart, label: "Interests received", value: stats ? stats.interests_received : pending, href: "/dashboard/interests" },
    { icon: MessageCircle, label: "Unread messages", value: unreadMessages, href: "/dashboard/messages" },
    { icon: HeartHandshake, label: "Mutual matches", value: stats ? stats.mutual_matches : pending, href: "/dashboard/matches" },
  ];

  return (
    <ProfileCard icon={Activity} title="Profile Activity" action={<ViewAllLink href="/dashboard/profile-activity" />}>
      <ul className="flex flex-1 flex-col gap-2">
        {rows.map((row) => (
          <li key={row.label}>
            <Link href={row.href} className="flex items-center gap-3 rounded-xl bg-wed-blush/45 px-3.5 py-2.5 text-[13px] text-member-ink transition-colors hover:bg-wed-blush/80">
              <row.icon className="h-[18px] w-[18px] shrink-0 text-wed-fuchsia" strokeWidth={1.6} />
              <span className="min-w-0 flex-1 truncate">{row.label}</span>
              <span className="text-[15px] font-bold tabular-nums text-wed-mulberry">{row.value}</span>
            </Link>
          </li>
        ))}
      </ul>
    </ProfileCard>
  );
}

// ---------------------------------------------------------------------------
// Row 4: education & career, family, partner preference
// ---------------------------------------------------------------------------

function TimelineItem({ icon: Icon, title, lines, last }: { icon: LucideIcon; title: string | null; lines: (string | null)[]; last?: boolean }) {
  const details = lines.filter((line): line is string => !!line);
  return (
    <li className="relative flex gap-3.5 pb-4 last:pb-0">
      {!last && <span className="absolute left-[11px] top-7 h-[calc(100%-1.75rem)] w-px bg-wed-rose/70" aria-hidden="true" />}
      <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-wed-blush text-wed-fuchsia">
        <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
      </span>
      <div className="min-w-0 text-[13px] leading-snug">
        <p className="truncate">
          <Value value={title} />
        </p>
        {details.map((line) => (
          <p key={line} className="truncate text-[12px] text-member-muted">
            {line}
          </p>
        ))}
      </div>
    </li>
  );
}

export function EducationCareerCard({ profile, onEdit }: { profile: ApiProfile; onEdit: (section: ProfileSectionKey) => void }) {
  return (
    <ProfileCard icon={GraduationCap} title="Education & Career" action={<EditLink onClick={() => onEdit("education")} label="education and career" />}>
      <ol className="flex flex-1 flex-col">
        <TimelineItem
          icon={GraduationCap}
          title={textOf(profile.highest_qualification)}
          lines={[joinText([profile.college, profile.university])]}
        />
        <TimelineItem
          icon={User}
          title={textOf(profile.designation) ?? textOf(profile.occupation)}
          lines={[
            joinText([textOf(profile.designation) ? profile.occupation : null, profile.company]),
            joinText([profile.work_location, profile.annual_income], " · "),
          ]}
          last
        />
      </ol>
    </ProfileCard>
  );
}

function DetailRows({ rows }: { rows: { label: string; value: string | null }[] }) {
  return (
    <dl className="flex flex-1 flex-col gap-2 text-[13px]">
      {rows.map((row) => (
        <div key={row.label} className="flex items-baseline gap-3">
          <dt className="w-[42%] shrink-0 text-member-muted">{row.label}</dt>
          <dd className="min-w-0 flex-1 break-words">
            <Value value={row.value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function siblingsText(profile: ApiProfile): string | null {
  const brothers = profile.brothers_count;
  const sisters = profile.sisters_count;
  if (brothers === null && sisters === null) return null;
  const parts: string[] = [];
  if (brothers) parts.push(`${brothers} ${brothers === 1 ? "brother" : "brothers"}`);
  if (sisters) parts.push(`${sisters} ${sisters === 1 ? "sister" : "sisters"}`);
  return parts.length ? parts.join(", ") : "None";
}

export function FamilyDetailsCard({ profile, onEdit }: { profile: ApiProfile; onEdit: (section: ProfileSectionKey) => void }) {
  return (
    <ProfileCard icon={Users} title="Family Details" action={<EditLink onClick={() => onEdit("family")} label="family details" />}>
      <DetailRows
        rows={[
          { label: "Father", value: joinText([profile.father_name, profile.father_occupation], " · ") },
          { label: "Mother", value: joinText([profile.mother_name, profile.mother_occupation], " · ") },
          { label: "Siblings", value: siblingsText(profile) },
          { label: "Family Type", value: textOf(profile.family_type) },
          { label: "Family Status", value: textOf(profile.family_status) },
          { label: "Native Place", value: textOf(profile.native_place) },
        ]}
      />
    </ProfileCard>
  );
}

export function PartnerPreferenceCard({ profile, onEdit }: { profile: ApiProfile; onEdit: (section: ProfileSectionKey) => void }) {
  const ageRange = textOf(profile.partner_age_range);
  return (
    <ProfileCard icon={Heart} title="Partner Preference" action={<EditLink onClick={() => onEdit("partner")} label="partner preference" />}>
      <DetailRows
        rows={[
          { label: "Age Range", value: ageRange ? (/[a-z]/i.test(ageRange) ? ageRange : `${ageRange} years`) : null },
          { label: "Height", value: textOf(profile.partner_height) },
          { label: "Marital Status", value: textOf(profile.partner_marital_status) },
          { label: "Education", value: textOf(profile.partner_education) },
          { label: "Location", value: joinText([profile.partner_state, profile.partner_country]) },
        ]}
      />
    </ProfileCard>
  );
}
