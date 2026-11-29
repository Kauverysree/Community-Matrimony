"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Camera,
  Check,
  FileText,
  Globe,
  GraduationCap,
  Heart,
  HeartHandshake,
  Home,
  Landmark,
  Languages,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Ruler,
  Scale,
  ShieldAlert,
  Sparkles,
  User,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";

import coverArt from "@/app/assets/optimized/23.jpg";
import { getMemberProfile, timeAgo, type MemberProfileView } from "@/lib/api/discovery";
import { extractApiErrorMessage } from "@/lib/api/client";
import { requestProfileAccess, respondToInterest } from "@/lib/api/profiles";
import { SendInterestDialog } from "@/components/dashboard/SendInterestDialog";
import { PercentRing } from "@/components/dashboard/profile/ProfileHero";
import { ProfileCard } from "@/components/dashboard/profile/ProfileCards";
import { joinText, splitList, textOf } from "@/components/dashboard/profile/profile-fields";
import { SmartImage } from "@/components/media/SmartImage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Row = { icon: LucideIcon; label: string; value: string | number | null | undefined };

/** Label/value rows with a leading icon. Rows the member has not filled are left out. */
function IconRows({ rows, stacked = false }: { rows: Row[]; stacked?: boolean }) {
  const shown = rows.map((row) => ({ ...row, text: textOf(row.value) })).filter((row) => row.text !== null);
  if (shown.length === 0) return <p className="text-[13px] italic text-member-muted/80">Not provided yet.</p>;
  return (
    <dl className="flex flex-1 flex-col text-[13px]">
      {shown.map((row) => (
        <div key={row.label} className="flex items-center gap-3 border-b border-member-line/70 py-[7px] last:border-b-0">
          <row.icon className="h-[17px] w-[17px] shrink-0 text-wed-peony" strokeWidth={1.5} />
          {stacked ? (
            <div className="min-w-0 leading-tight">
              <dt className="text-[11.5px] text-member-muted">{row.label}</dt>
              <dd className="break-words font-semibold text-member-ink">{row.text}</dd>
            </div>
          ) : (
            <>
              <dt className="w-[38%] shrink-0 text-member-muted">{row.label}</dt>
              <dd className="min-w-0 flex-1 break-words font-semibold text-member-ink">{row.text}</dd>
            </>
          )}
        </div>
      ))}
    </dl>
  );
}

function LockedNotice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-3 rounded-xl border border-wed-petal bg-wed-blush/50 px-4 py-3 text-[12.5px] leading-snug text-wed-mulberry">
      <Lock className="h-4 w-4 shrink-0 text-wed-fuchsia" strokeWidth={1.6} />
      <span>{children}</span>
    </p>
  );
}

/**
 * Small running strip of what the viewer and this member match on. The items
 * come from the server (MemberProfileView.match_highlights), the same checks
 * that produce the match percentage.
 */
function MatchHighlightsStrip({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  const group = (hidden: boolean) => (
    <ul className="flex shrink-0 items-center gap-2 pr-2" aria-hidden={hidden || undefined}>
      {items.map((item) => (
        <li key={item} className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-wed-blush/80 px-3 py-1 text-[12.5px] text-wed-mulberry">
          <Check className="h-3.5 w-3.5 text-emerald-600" strokeWidth={2.5} /> {item}
        </li>
      ))}
    </ul>
  );
  return (
    <section className="member-card flex items-center gap-3 py-2 pl-4 pr-2" aria-label="What you match on">
      <p className="flex shrink-0 items-center gap-1.5 text-[12.5px] font-semibold text-wed-mulberry">
        <HeartHandshake className="h-4 w-4 text-wed-fuchsia" strokeWidth={1.7} /> You match on
        <span className="rounded-full bg-wed-fuchsia px-1.5 text-[11px] font-semibold tabular-nums text-white">{items.length}</span>
      </p>
      <div className="member-marquee min-w-0 flex-1" style={{ "--marquee-duration": `${Math.max(18, items.length * 5)}s` } as React.CSSProperties}>
        <div className="member-marquee-track">
          {group(false)}
          {group(true)}
        </div>
      </div>
    </section>
  );
}

/** "Edit" appears only when a member is looking at their own profile. */
function OwnEditLink({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <Link href="/dashboard/my-profile" className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-wed-fuchsia hover:underline">
      <Pencil className="h-3.5 w-3.5" strokeWidth={1.8} /> Edit
    </Link>
  );
}

const ACTION_BUTTON = "inline-flex h-10 w-full items-center justify-center gap-2.5 rounded-xl px-5 text-[14px] font-semibold transition disabled:pointer-events-none disabled:opacity-60";
const ACTION_PRIMARY = cn(ACTION_BUTTON, "btn-brand-gradient");
const ACTION_OUTLINE = cn(ACTION_BUTTON, "border border-wed-petal bg-white text-wed-mulberry hover:bg-wed-blush/70");

function siblingsText(profile: MemberProfileView): string | null {
  const { brothers_count: brothers, sisters_count: sisters } = profile;
  if (brothers === null && sisters === null) return null;
  const parts: string[] = [];
  if (brothers) parts.push(`${brothers} ${brothers === 1 ? "brother" : "brothers"}`);
  if (sisters) parts.push(`${sisters} ${sisters === 1 ? "sister" : "sisters"}`);
  return parts.length ? parts.join(", ") : "None";
}

function formatDate(value: string | null): string | null {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;
  if (!match) return textOf(value);
  // Built from the parts so the date never shifts with the viewer's time zone.
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/**
 * Another member's profile as the signed-in member is allowed to see it
 * (GET /profiles/{id}/browse). Contact, family and horoscope details are
 * masked by the server until an interest is accepted or access is granted;
 * this page only lays out what comes back and never fills gaps with samples.
 */
export default function MemberProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [profile, setProfile] = React.useState<MemberProfileView | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [activePhoto, setActivePhoto] = React.useState(0);
  const [interestOpen, setInterestOpen] = React.useState(false);

  const [reloadToken, setReloadToken] = React.useState(0);
  const load = React.useCallback(() => setReloadToken((n) => n + 1), []);

  React.useEffect(() => {
    let cancelled = false;
    getMemberProfile(params.id)
      .then((data) => {
        if (cancelled) return;
        setProfile(data);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) setError(extractApiErrorMessage(err, "Could not load this profile"));
      });
    return () => {
      cancelled = true;
    };
  }, [params.id, reloadToken]);

  const act = async (key: string, fn: () => Promise<unknown>, success: string) => {
    setBusy(key);
    try {
      await fn();
      toast.success(success);
      load();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, "Something went wrong"));
    } finally {
      setBusy(null);
    }
  };

  if (error) {
    return (
      <div className="member-card flex flex-col items-center gap-3 p-10 text-center">
        <ShieldAlert className="h-6 w-6 text-member-muted" />
        <p className="text-sm text-member-muted">{error}</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.back()}>
            Go back
          </Button>
          <Button onClick={load}>Retry</Button>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <Loader2 className="h-5 w-5 animate-spin text-member-muted" />
      </div>
    );
  }

  const photos = profile.photos.length > 0 ? profile.photos : profile.photo_url ? [profile.photo_url] : [];
  const photo = photos[activePhoto] ?? photos[0] ?? null;
  const photosPrivate = photos.length === 0 && (profile.photo_locked || !profile.photo_visible);
  const interest = profile.interest;
  const isSelf = profile.is_self;
  const canMessage = interest.status === "accepted" && !!profile.user_id;
  const hobbies = splitList(profile.hobbies);
  const about = textOf(profile.about_me);

  const hasAny = (...values: unknown[]) => values.some((value) => textOf(value) !== null);
  // What this member has filled in that you are able to see right now.
  const available: { label: string; done: boolean }[] = [
    { label: "Basic Details", done: hasAny(profile.age, profile.height, profile.marital_status, profile.religion) },
    { label: "Education & Career", done: hasAny(profile.highest_qualification, profile.occupation) },
    { label: "Family Details", done: hasAny(profile.family_type, profile.family_status, profile.native_place, profile.father_name) },
    { label: "Partner Preferences", done: hasAny(profile.partner_age_range, profile.partner_education, profile.partner_religion, profile.partner_marital_status) },
    { label: "About Me", done: about !== null },
    { label: "Contact Information", done: !profile.locked && hasAny(profile.mobile_number, profile.email) },
    { label: "Horoscope", done: profile.horoscope_visible && hasAny(profile.rasi, profile.nakshatra, profile.horoscope_pdf_url) },
  ];

  const summaryLines = [
    joinText([profile.age ? `${profile.age} yrs` : null, profile.height, profile.marital_status, profile.state], " • "),
    joinText([profile.highest_qualification, profile.occupation, profile.annual_income], " • "),
    joinText([profile.religion, profile.community ?? profile.caste, profile.mother_tongue], "  |  "),
  ].filter((line): line is string => line !== null);

  const horoscopePending = profile.horoscope_access_status === "pending";
  const photoPending = profile.photo_access_status === "pending";

  return (
    <div className="flex flex-col gap-3.5">
      <Link href="/dashboard/matches" className="inline-flex w-fit items-center gap-1.5 text-[12.5px] font-medium text-wed-fuchsia hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to matches
      </Link>

      <SendInterestDialog recipient={{ id: profile.id, name: profile.name }} open={interestOpen} onOpenChange={setInterestOpen} onSent={load} />

      {/* Row 1: who they are + how well they match */}
      <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="member-card relative overflow-hidden">
          <Image src={coverArt} alt="" fill priority sizes="(min-width: 1280px) 900px, 100vw" placeholder="blur" className="object-cover object-[80%_center]" />
          <div className="absolute inset-0 bg-gradient-to-r from-white/90 via-white/90 via-50% to-white/80 md:from-white md:via-white/95 md:to-white/35 lg:via-white/90 lg:via-45% lg:to-white/10" />

          {/* No z-index here: it would trap the photo lightbox under the top bar. */}
          <div className="relative flex h-full flex-col items-center gap-4 p-5 text-center md:flex-row md:items-center md:gap-6 md:px-7 md:text-left">
            <div className="flex shrink-0 flex-col items-center gap-2">
              <span className="relative block h-[116px] w-[116px] rounded-full bg-white p-1 shadow-[0_10px_28px_-14px_rgb(100_22_48_/_0.45)] ring-1 ring-wed-petal">
                {photo ? (
                  // sm/md rendition inline; a click opens the HD version with zoom.
                  <SmartImage src={photo} alt={profile.name} sizes="116px" className="h-full w-full overflow-hidden rounded-full" onExpired={load} priority />
                ) : (
                  <span className="flex h-full w-full flex-col items-center justify-center gap-1 rounded-full bg-wed-blush text-wed-mulberry/50">
                    {photosPrivate ? <Lock className="h-6 w-6" strokeWidth={1.6} /> : <span className="font-heading text-[36px]">{profile.name.trim().charAt(0).toUpperCase() || "?"}</span>}
                  </span>
                )}
                {profile.is_online && <span className="absolute right-2 top-2 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500" title="Online now" />}
                {photos.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setActivePhoto((index) => (index + 1) % photos.length)}
                    aria-label={`Show next photo (${activePhoto + 1} of ${photos.length})`}
                    title={`Photo ${activePhoto + 1} of ${photos.length}`}
                    className="absolute -bottom-0.5 -right-0.5 flex h-9 w-9 items-center justify-center rounded-full border border-member-line bg-white text-wed-fuchsia shadow-[0_4px_12px_-4px_rgb(100_22_48_/_0.35)] hover:bg-wed-blush"
                  >
                    <Camera className="h-4 w-4" strokeWidth={1.7} />
                  </button>
                )}
              </span>
              {photosPrivate && <span className="text-[11.5px] text-member-muted">Photos are private</span>}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 md:justify-start">
                <h1 className="font-heading text-[26px] font-semibold leading-tight text-wed-mulberry">{profile.name}</h1>
                {profile.is_selfie_verified && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[12px] font-medium text-emerald-700">
                    <BadgeCheck className="h-3.5 w-3.5" /> Verified
                  </span>
                )}
                {isSelf && <span className="rounded-full bg-wed-blush px-3 py-1 text-[12px] font-medium text-wed-mulberry">This is you</span>}
              </div>
              <p className="mt-1 text-[12.5px] tracking-wide text-member-muted">
                {profile.profile_code}
                {profile.last_active_at && ` · Active ${timeAgo(profile.last_active_at)}`}
              </p>

              <div className="mt-2.5 flex flex-col gap-1 text-[13.5px] text-member-ink">
                {summaryLines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
                {/* The state is already on the first line; show the location only when it adds something. */}
                {profile.location && profile.location !== profile.state && (
                  <p className="flex items-center justify-center gap-1.5 md:justify-start">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-wed-fuchsia" strokeWidth={1.6} /> {profile.location}
                  </p>
                )}
              </div>

              {!isSelf && interest.message && (interest.status === "pending" || interest.status === "accepted") && (
                <div className="mt-3 max-w-xl rounded-xl border border-wed-petal bg-white/80 px-4 py-2.5 text-left">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-wed-fuchsia">
                    {interest.direction === "received" ? `${profile.name}'s message to you` : "Your message"}
                  </p>
                  <p className="mt-1 whitespace-pre-line break-words font-heading text-[14px] italic text-member-ink">“{interest.message}”</p>
                </div>
              )}
            </div>

            {isSelf ? (
              <div className="flex w-full shrink-0 flex-col gap-2.5 sm:w-auto md:w-[208px]">
                <Link href="/dashboard/my-profile" className={ACTION_PRIMARY}>
                  <Pencil className="h-4 w-4" strokeWidth={1.8} /> Edit Profile
                </Link>
              </div>
            ) : (
              <div className="flex w-full shrink-0 flex-col gap-2.5 sm:w-auto md:w-[208px]">
                {interest.status === "none" || interest.status === "withdrawn" || interest.status === "declined" ? (
                  <button type="button" onClick={() => setInterestOpen(true)} disabled={busy !== null} className={ACTION_PRIMARY}>
                    <Heart className="h-4 w-4" strokeWidth={1.8} />
                    {interest.status === "none" ? "Send Interest" : "Send Interest Again"}
                  </button>
                ) : interest.status === "pending" && interest.direction === "received" && interest.id ? (
                  <>
                    <button type="button" onClick={() => act("accept", () => respondToInterest(interest.id!, true), "Interest accepted")} disabled={busy !== null} className={ACTION_PRIMARY}>
                      <Check className="h-4 w-4" strokeWidth={2} /> Accept Interest
                    </button>
                    <button type="button" onClick={() => act("decline", () => respondToInterest(interest.id!, false), "Interest declined")} disabled={busy !== null} className={ACTION_OUTLINE}>
                      <X className="h-4 w-4" strokeWidth={2} /> Decline
                    </button>
                  </>
                ) : interest.status === "pending" ? (
                  <span className={cn(ACTION_OUTLINE, "cursor-default hover:bg-white")}>
                    <HeartHandshake className="h-4 w-4 text-wed-fuchsia" strokeWidth={1.8} /> Interest Sent
                  </span>
                ) : interest.status === "accepted" ? (
                  <span className={cn(ACTION_BUTTON, "cursor-default bg-emerald-50 text-emerald-700")}>
                    <HeartHandshake className="h-4 w-4" strokeWidth={1.8} /> Mutual Match
                  </span>
                ) : null}

                {canMessage && (
                  <Link href={`/dashboard/messages?with=${profile.user_id}`} className={ACTION_OUTLINE}>
                    <MessageCircle className="h-4 w-4 text-wed-fuchsia" strokeWidth={1.8} /> Message
                  </Link>
                )}

                {!profile.horoscope_visible && (
                  <button
                    type="button"
                    disabled={busy !== null || horoscopePending || profile.horoscope_access_status === "approved"}
                    onClick={() => act("horoscope", () => requestProfileAccess(profile.id, "horoscope"), "Horoscope access requested")}
                    className={ACTION_OUTLINE}
                  >
                    <Sparkles className="h-4 w-4 text-wed-fuchsia" strokeWidth={1.8} />
                    {horoscopePending ? "Horoscope Requested" : "Request Horoscope"}
                  </button>
                )}

                {!profile.photo_visible && (
                  <button
                    type="button"
                    disabled={busy !== null || photoPending || profile.photo_access_status === "approved"}
                    onClick={() => act("photo", () => requestProfileAccess(profile.id, "photo"), "Photo access requested")}
                    className={ACTION_OUTLINE}
                  >
                    <Camera className="h-4 w-4 text-wed-fuchsia" strokeWidth={1.8} />
                    {photoPending ? "Photos Requested" : "Request Photos"}
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="member-card flex flex-col gap-3 p-4">
          <h2 className="font-heading text-[17px] font-semibold text-wed-mulberry">Profile Match</h2>
          <div className="flex flex-1 items-center gap-5">
            <div className="flex shrink-0 flex-col items-center gap-2">
              <PercentRing percent={profile.compatibility} label="Match with your partner preferences" />
              <p className="max-w-[110px] text-center text-[11.5px] leading-snug text-member-muted">Matches with your preferences</p>
            </div>
            <ul className="flex min-w-0 flex-1 flex-col gap-1.5" aria-label="Details available on this profile">
              {available.map((item) => (
                <li key={item.label} className="flex items-center gap-2 text-[12.5px] text-member-ink">
                  <span
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                      item.done ? "border-emerald-600 bg-emerald-600 text-white" : "border-member-muted/60 bg-white",
                    )}
                    aria-hidden="true"
                  >
                    {item.done && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
                  </span>
                  <span className="truncate">{item.label}</span>
                  <span className="sr-only">{item.done ? "available" : "not available yet"}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {!isSelf && <MatchHighlightsStrip items={profile.match_highlights ?? []} />}

      {/* Row 2 */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-4">
        <ProfileCard icon={User} title="Personal Details" action={<OwnEditLink show={isSelf} />}>
          <IconRows
            rows={[
              { icon: User, label: "Age", value: profile.age ? `${profile.age} years` : null },
              { icon: Calendar, label: "Date of Birth", value: formatDate(profile.date_of_birth) },
              { icon: Ruler, label: "Height", value: profile.height },
              { icon: Scale, label: "Weight", value: profile.weight },
              { icon: Heart, label: "Marital Status", value: profile.marital_status },
              { icon: Landmark, label: "Religion", value: profile.religion },
              { icon: Users, label: "Community", value: profile.community },
              { icon: Users, label: "Caste", value: profile.caste },
              { icon: Users, label: "Sub Caste", value: profile.sub_caste },
              { icon: Languages, label: "Mother Tongue", value: profile.mother_tongue },
              { icon: MapPin, label: "Location", value: profile.location },
              { icon: MapPin, label: "State", value: profile.state },
            ]}
          />
        </ProfileCard>

        <ProfileCard icon={GraduationCap} title="Education & Career" action={<OwnEditLink show={isSelf} />}>
          <IconRows
            stacked
            rows={[
              { icon: GraduationCap, label: "Highest Qualification", value: profile.highest_qualification },
              { icon: Landmark, label: "College / University", value: joinText([profile.college, profile.university]) },
              { icon: User, label: "Occupation", value: joinText([profile.occupation, profile.designation], " · ") },
              { icon: Home, label: "Company", value: profile.company },
              { icon: Wallet, label: "Annual Income", value: profile.annual_income },
              { icon: MapPin, label: "Work Location", value: profile.work_location },
            ]}
          />
        </ProfileCard>

        <ProfileCard icon={Users} title="Family Details" action={<OwnEditLink show={isSelf} />}>
          <IconRows
            rows={[
              { icon: Users, label: "Family Type", value: profile.family_type },
              { icon: Home, label: "Family Status", value: profile.family_status },
              { icon: User, label: "Father", value: profile.locked ? null : joinText([profile.father_name, profile.father_occupation], " · ") },
              { icon: User, label: "Mother", value: profile.locked ? null : joinText([profile.mother_name, profile.mother_occupation], " · ") },
              { icon: Users, label: "Siblings", value: profile.locked ? null : siblingsText(profile) },
              { icon: MapPin, label: "Native Place", value: profile.native_place },
            ]}
          />
          {profile.locked && (
            <div className="mt-3">
              <LockedNotice>Parents&apos; and siblings&apos; details become visible once an interest is accepted between you.</LockedNotice>
            </div>
          )}
        </ProfileCard>

        <ProfileCard icon={Heart} title="Partner Preferences" action={<OwnEditLink show={isSelf} />}>
          <IconRows
            rows={[
              { icon: Calendar, label: "Age Range", value: profile.partner_age_range && !/[a-z]/i.test(profile.partner_age_range) ? `${profile.partner_age_range} years` : profile.partner_age_range },
              { icon: Ruler, label: "Height", value: profile.partner_height },
              { icon: GraduationCap, label: "Education", value: profile.partner_education },
              { icon: User, label: "Occupation", value: profile.partner_occupation },
              { icon: Heart, label: "Marital Status", value: profile.partner_marital_status },
              { icon: Landmark, label: "Religion", value: profile.partner_religion },
              { icon: Users, label: "Community", value: profile.partner_community },
              { icon: MapPin, label: "State", value: profile.partner_state },
              { icon: Globe, label: "Country", value: profile.partner_country },
            ]}
          />
        </ProfileCard>
      </div>

      {/* Row 3 */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2 min-[87.5rem]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="lg:col-span-2 min-[87.5rem]:col-span-1">
          <ProfileCard icon={FileText} title="About Me" action={<OwnEditLink show={isSelf} />}>
            {about ? (
              <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-member-ink">{about}</p>
            ) : (
              <p className="text-[13.5px] italic text-member-muted/80">No introduction written yet.</p>
            )}
            {hobbies.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {hobbies.map((hobby) => (
                  <li key={hobby} className="rounded-full bg-wed-blush/70 px-3.5 py-1.5 text-[12px] text-member-ink">
                    {hobby}
                  </li>
                ))}
              </ul>
            )}
          </ProfileCard>
        </div>

        <ProfileCard icon={Phone} title="Contact Information" action={<OwnEditLink show={isSelf} />}>
          {profile.locked ? (
            <LockedNotice>Mobile number, email and address become visible once an interest is accepted between you.</LockedNotice>
          ) : (
            <IconRows
              rows={[
                { icon: Phone, label: "Mobile", value: profile.mobile_number },
                { icon: Phone, label: "Alternate", value: profile.alternate_mobile },
                { icon: Mail, label: "Email", value: profile.email },
                { icon: Home, label: "Address", value: profile.address },
                { icon: MapPin, label: "Pincode", value: profile.pincode },
              ]}
            />
          )}
        </ProfileCard>

        <ProfileCard
          icon={Sparkles}
          title="Horoscope"
          action={
            profile.horoscope_pdf_url ? (
              <a href={profile.horoscope_pdf_url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-wed-fuchsia hover:underline">
                <FileText className="h-3.5 w-3.5" strokeWidth={1.8} /> View
              </a>
            ) : (
              <OwnEditLink show={isSelf} />
            )
          }
        >
          {profile.horoscope_visible || hasAny(profile.rasi, profile.nakshatra, profile.gothram, profile.lagnam) ? (
            <IconRows
              rows={[
                { icon: Sparkles, label: "Rasi", value: profile.rasi },
                { icon: Sparkles, label: "Nakshatra", value: profile.nakshatra },
                { icon: Landmark, label: "Gothram", value: profile.gothram },
                { icon: Sparkles, label: "Lagnam", value: profile.lagnam },
                { icon: Calendar, label: "Time of Birth", value: profile.birth_time },
                { icon: MapPin, label: "Place of Birth", value: profile.birth_place },
              ]}
            />
          ) : null}
          {!profile.horoscope_visible && (
            <div className="mt-3 first:mt-0">
              <LockedNotice>
                {horoscopePending
                  ? "You have requested this horoscope. It will appear here once the member approves."
                  : "Full horoscope details are shared on request. Use “Request Horoscope” above."}
              </LockedNotice>
            </div>
          )}
        </ProfileCard>
      </div>
    </div>
  );
}
