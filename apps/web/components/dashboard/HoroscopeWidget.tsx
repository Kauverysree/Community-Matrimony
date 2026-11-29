"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CalendarDays,
  ChartColumn,
  Check,
  Clock,
  FileText,
  Heart,
  Loader2,
  Lock,
  MapPin,
  Moon,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Sun,
  X,
  type LucideIcon,
} from "lucide-react";

import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { extractApiErrorMessage } from "@/lib/api/client";
import { listNakshatras, listRasis, type MasterListItem } from "@/lib/api/community-master";
import { updateMyProfile, type ApiProfile } from "@/lib/api/profiles";
import { useAuthStore } from "@/lib/stores/auth-store";
import { ZodiacWheel } from "./ZodiacWheel";

const FORM_ID = "horoscope-birth-form";
const REPORT_HREF = "/dashboard/photos-horoscope/preview";

/** "1995-07-14" -> "14 Jul 1995". Parsed by hand so the member's timezone
 *  can never shift the day. Anything else is shown as saved. */
function formatBirthDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** "14:05" or "14:05:00" -> "2:05 PM". Anything else is shown as saved. */
function formatBirthTime(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value.trim());
  if (!match) return value;
  const hours = Number(match[1]);
  if (hours > 23) return value;
  return `${hours % 12 || 12}:${match[2]} ${hours < 12 ? "AM" : "PM"}`;
}

type FieldKey = "rasi" | "nakshatra" | "date_of_birth" | "birth_time" | "birth_place" | "lagnam";
type Draft = Record<FieldKey, string>;

/** A saved time ("14:05", "14:05:00" or "2:05 PM") as a time-input value
 *  ("14:05"); empty when it is missing or written some other way. */
function toTimeInput(value: string | null | undefined): string {
  if (!value) return "";
  const text = value.trim();
  const plain = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(text);
  if (plain && Number(plain[1]) < 24) return `${plain[1].padStart(2, "0")}:${plain[2]}`;
  const meridiem = /^(\d{1,2})[:.](\d{2})\s*([ap])\.?m\.?$/i.exec(text);
  if (meridiem && Number(meridiem[1]) >= 1 && Number(meridiem[1]) <= 12) {
    const hours = (Number(meridiem[1]) % 12) + (meridiem[3].toLowerCase() === "p" ? 12 : 0);
    return `${String(hours).padStart(2, "0")}:${meridiem[2]}`;
  }
  return "";
}

function draftOf(profile: ApiProfile | null): Draft {
  return {
    rasi: profile?.rasi ?? "",
    nakshatra: profile?.nakshatra ?? "",
    date_of_birth: (profile?.date_of_birth ?? "").slice(0, 10),
    birth_time: toTimeInput(profile?.birth_time),
    birth_place: profile?.birth_place ?? "",
    lagnam: profile?.lagnam ?? "",
  };
}

const CONTROL = "h-9 px-2.5 text-[14px] text-member-ink";

const INSIGHTS: Array<{ label: string; icon: LucideIcon; tone: string }> = [
  { label: "Rasi Compatibility", icon: Heart, tone: "text-wed-pink" },
  { label: "Nakshatra Match", icon: Star, tone: "text-wed-gold" },
  { label: "Dosha Analysis", icon: ChartColumn, tone: "text-wed-gold" },
  { label: "Detailed Report", icon: FileText, tone: "text-wed-gold" },
];

const INNER_CARD = "rounded-2xl border border-member-line bg-white/85 p-5";

/**
 * Dashboard Horoscope section: a zodiac wheel, the member's own birth details
 * as saved on their profile, what horoscope matching offers, and how complete
 * the details are. Every value comes from the profile returned by the API;
 * nothing is predicted or invented here (the platform records the member's
 * chart, it does not run an astrology engine on this card).
 */
export function HoroscopePanel({ profile }: { profile: ApiProfile | null }) {
  const router = useRouter();
  const setProfile = useAuthStore((state) => state.setProfile);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => draftOf(profile));
  const [rasis, setRasis] = useState<MasterListItem[] | null>(null);
  const [nakshatras, setNakshatras] = useState<MasterListItem[] | null>(null);

  const details: Array<{ key: FieldKey; label: string; icon: LucideIcon; value: string | null; editOnly?: boolean }> = [
    { key: "rasi", label: "Rasi", icon: Sun, value: profile?.rasi || null },
    { key: "nakshatra", label: "Nakshatra", icon: Moon, value: profile?.nakshatra || null },
    { key: "date_of_birth", label: "Date of Birth", icon: CalendarDays, value: formatBirthDate(profile?.date_of_birth) },
    { key: "birth_time", label: "Time of Birth", icon: Clock, value: formatBirthTime(profile?.birth_time) },
    { key: "birth_place", label: "Place of Birth", icon: MapPin, value: profile?.birth_place || null },
    // Sixth detail: counted in the progress and offered while editing. The
    // read-only card keeps the five rows of the design.
    { key: "lagnam", label: "Lagnam", icon: Sparkles, value: profile?.lagnam || null, editOnly: true },
  ];
  const rows = editing ? details : details.filter((detail) => !detail.editOnly);
  const added = details.filter((detail) => detail.value).length;
  const total = details.length;
  const percent = Math.round((added / total) * 100);
  const complete = added === total;
  const started = added > 0;

  // The rasi and nakshatra choices come from the master lists in the
  // database; they are fetched the first time the member starts editing.
  const loadChoices = () => {
    if (rasis === null) {
      listRasis()
        .then(setRasis)
        .catch(() => setRasis([]));
    }
    if (nakshatras === null) {
      listNakshatras()
        .then(setNakshatras)
        .catch(() => setNakshatras([]));
    }
  };

  /** Opens the birth details for editing, right here on the card, with the
   *  cursor on the first detail that is still missing. */
  const startEditing = () => {
    if (!profile) return;
    const next = draftOf(profile);
    setDraft(next);
    setEditing(true);
    loadChoices();
    const firstEmpty = details.find((detail) => !next[detail.key])?.key ?? details[0].key;
    requestAnimationFrame(() => document.getElementById(`horoscope-${firstEmpty}`)?.focus());
  };

  const setField = (key: FieldKey, value: string) => setDraft((current) => ({ ...current, [key]: value }));

  /** Saves only what changed, then opens the horoscope template preview. */
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!profile || saving) return;
    const saved = draftOf(profile);
    const changes: Partial<Record<FieldKey, string | null>> = {};
    for (const { key } of details) {
      const value = draft[key].trim();
      if (value === saved[key]) continue;
      // The time is stored the way it is printed on the horoscope ("6:45 AM").
      changes[key] = value === "" ? null : key === "birth_time" ? formatBirthTime(value) : value;
    }
    if (changes.date_of_birth && changes.date_of_birth > new Date().toISOString().slice(0, 10)) {
      toast.error("Date of birth cannot be in the future");
      return;
    }
    if (Object.keys(changes).length === 0) {
      setEditing(false);
      router.push(REPORT_HREF);
      return;
    }
    setSaving(true);
    try {
      const updated = await updateMyProfile(changes);
      setProfile(updated);
      toast.success("Birth details saved");
      setEditing(false);
      router.push(REPORT_HREF);
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not save your birth details"));
    } finally {
      setSaving(false);
    }
  };

  const control = (key: FieldKey, label: string) => {
    const id = `horoscope-${key}`;
    const value = draft[key];
    const options = key === "rasi" ? rasis : key === "nakshatra" ? nakshatras : null;
    if ((key === "rasi" || key === "nakshatra") && (options === null || options.length > 0)) {
      return (
        <Select id={id} aria-label={label} className={CONTROL} value={value} disabled={saving} onChange={(e) => setField(key, e.target.value)}>
          <option value="">{options === null ? "Loading…" : `Select ${label.toLowerCase()}`}</option>
          {/* Keep a saved value that is not in the master list selectable. */}
          {value && !options?.some((option) => option.name === value) && <option value={value}>{value}</option>}
          {options?.map((option) => (
            <option key={option.id} value={option.name}>
              {option.name}
            </option>
          ))}
        </Select>
      );
    }
    return (
      <Input
        id={id}
        aria-label={label}
        className={CONTROL}
        type={key === "date_of_birth" ? "date" : key === "birth_time" ? "time" : "text"}
        max={key === "date_of_birth" ? new Date().toISOString().slice(0, 10) : undefined}
        maxLength={key === "birth_place" ? 150 : key === "date_of_birth" || key === "birth_time" ? undefined : 50}
        placeholder={key === "birth_place" ? "City, State" : undefined}
        value={value}
        disabled={saving}
        onChange={(e) => setField(key, e.target.value)}
      />
    );
  };

  return (
    <section
      id="horoscope-widget"
      aria-labelledby="horoscope-heading"
      className="member-card relative overflow-hidden bg-gradient-to-br from-white via-wed-ivory to-wed-blush/70 p-5"
    >
      {/* leaf sprig, top right */}
      <svg viewBox="0 0 150 140" className="pointer-events-none absolute -right-2 -top-2 h-32 w-36 text-wed-rose opacity-40" aria-hidden="true" focusable="false">
        <g fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1">
          <path d="M140 132 C 118 96 96 62 60 24" fill="none" />
          <path d="M60 24 C 62 4 80 0 92 2 C 92 18 80 28 60 24 Z" />
          <path d="M82 52 C 92 30 112 26 126 30 C 122 48 104 58 82 52 Z" />
          <path d="M74 44 C 52 44 40 58 38 72 C 54 74 70 64 74 44 Z" />
          <path d="M106 86 C 120 68 138 68 150 74 C 142 90 124 96 106 86 Z" />
          <path d="M98 76 C 76 80 68 96 68 110 C 84 108 98 96 98 76 Z" />
        </g>
      </svg>

      <header className="relative flex items-center gap-3.5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-wed-blush text-wed-gold">
          <Star className="h-6 w-6" strokeWidth={1.7} />
        </span>
        <div className="min-w-0">
          <h2 id="horoscope-heading" className="font-heading text-[26px] font-semibold leading-tight text-wed-mulberry">
            Horoscope
          </h2>
          <p className="text-[13.5px] text-member-muted">Add your rasi, nakshatra and birth details to find better compatible matches.</p>
        </div>
      </header>

      <div className="relative mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1.3fr)_minmax(0,1.4fr)_minmax(0,0.95fr)]">
        <div className="hidden items-center justify-center xl:flex">
          <ZodiacWheel className="h-auto w-full max-w-[360px]" />
        </div>

        {/* Your Birth Details: read-only rows, or the same rows as a form */}
        <form id={FORM_ID} onSubmit={save} className={`${INNER_CARD} flex flex-col`} noValidate>
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-heading text-[18px] font-semibold text-wed-mulberry">Your Birth Details</h3>
            {editing ? (
              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={saving}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-wed-blush/70 px-3 text-[13px] font-semibold text-wed-mulberry transition-colors hover:bg-wed-blush disabled:opacity-60"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} /> Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={startEditing}
                disabled={!profile}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-wed-blush/70 px-3 text-[13px] font-semibold text-wed-mulberry transition-colors hover:bg-wed-blush disabled:opacity-60"
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.8} /> {started ? "Edit" : "Add"}
              </button>
            )}
          </div>
          <dl className="mt-2">
            {rows.map((detail, index) => (
              <div key={detail.key} className="flex items-center gap-4">
                <detail.icon className="h-[22px] w-[22px] shrink-0 text-wed-gold" strokeWidth={1.5} />
                <div className={`flex min-w-0 flex-1 items-center gap-3 ${editing ? "py-1" : "py-3"} ${index > 0 ? "border-t border-member-line" : ""}`}>
                  <dt className={`${editing ? "w-[34%] sm:w-[42%]" : "w-[42%]"} shrink-0 text-[14px] text-member-muted`}>{detail.label}</dt>
                  {editing ? (
                    <dd className="min-w-0 flex-1">{control(detail.key, detail.label)}</dd>
                  ) : (
                    <dd className={`min-w-0 break-words text-[14px] ${detail.value ? "font-medium text-member-ink" : "text-member-muted/70"}`}>
                      {detail.value ?? "Not added"}
                    </dd>
                  )}
                </div>
              </div>
            ))}
          </dl>
          {/* On a phone the action card is far below, so the form carries its own save. */}
          {editing && (
            <button
              type="submit"
              disabled={saving}
              className="btn-brand-gradient mt-3 inline-flex h-11 items-center justify-center gap-2 px-5 text-[14px] font-semibold disabled:opacity-70 md:hidden"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" strokeWidth={2} />}
              {saving ? "Saving…" : "Save & View Horoscope"}
            </button>
          )}
        </form>

        {/* Compatibility Insights */}
        <div className={`${INNER_CARD} flex flex-col`}>
          <h3 className="font-heading text-[18px] font-semibold text-wed-mulberry">Compatibility Insights</h3>
          <p className="mt-0.5 text-[13.5px] text-member-muted">Know your potential match compatibility.</p>

          <div className="mt-4 flex items-center gap-3.5 rounded-2xl bg-wed-blush/60 px-4 py-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-wed-petal/70 text-wed-pink">
              <Heart className="h-5 w-5" strokeWidth={1.8} />
            </span>
            <p className="text-[13.5px] leading-snug text-member-ink">
              {complete
                ? "Your rasi, nakshatra and birth details are saved, so members can check horoscope compatibility with you."
                : "Detailed horoscope matching will be available once you add your rasi, nakshatra and birth details."}
            </p>
          </div>

          <ul className="mt-auto grid grid-cols-2 gap-y-4 pt-5 sm:grid-cols-4 sm:divide-x sm:divide-member-line">
            {INSIGHTS.map((insight) => (
              <li key={insight.label} className="flex flex-col items-center gap-2 px-1.5 text-center">
                <span className={`flex h-12 w-12 items-center justify-center rounded-full bg-wed-blush/70 ${insight.tone}`}>
                  <insight.icon className="h-[22px] w-[22px]" strokeWidth={1.7} />
                </span>
                <span className="text-[13px] leading-tight text-member-ink">{insight.label}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Progress and actions */}
        <div className={`${INNER_CARD} flex flex-col gap-4 md:col-span-2 xl:col-span-1`}>
          <div>
            <p className="text-[13.5px] text-member-muted">
              {profile ? `${added} of ${total} details added` : "Loading your details…"}
            </p>
            <div className="mt-2 flex items-center gap-3">
              <div
                className="h-2 flex-1 overflow-hidden rounded-full bg-wed-petal/60"
                role="progressbar"
                aria-label="Birth details added"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
              >
                <div className="h-full rounded-full bg-gradient-to-r from-wed-fuchsia to-wed-pink transition-[width] duration-500" style={{ width: `${percent}%` }} />
              </div>
              <span className="text-[13.5px] font-bold text-wed-mulberry">{percent}%</span>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-wed-blush/70 px-4 py-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/70 text-wed-fuchsia">
              {complete ? <Check className="h-5 w-5" strokeWidth={2} /> : <Lock className="h-5 w-5" strokeWidth={1.8} />}
            </span>
            <p className="text-[13.5px] leading-snug text-wed-fuchsia">
              {complete
                ? "All birth details added. Your full horoscope report is ready to view."
                : "Add birth details to unlock full horoscope report and get better match suggestions."}
            </p>
          </div>

          <div className="mt-auto flex flex-col gap-3 md:flex-row xl:flex-col">
            {editing ? (
              // Keyed so React swaps the element: reusing the "Add" button's DOM
              // node here would let the click that opened the form also submit it.
              <button
                key="save"
                type="submit"
                form={FORM_ID}
                disabled={saving}
                className="btn-brand-gradient inline-flex h-12 flex-1 items-center justify-center gap-2.5 px-5 text-[15px] font-semibold disabled:opacity-70 xl:flex-none"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-5 w-5" strokeWidth={2} />}
                {saving ? "Saving…" : "Save & View Horoscope"}
              </button>
            ) : (
              <button
                key="edit"
                type="button"
                onClick={startEditing}
                disabled={!profile}
                className="btn-brand-gradient inline-flex h-12 flex-1 items-center justify-center gap-2.5 px-5 text-[15px] font-semibold disabled:opacity-70 xl:flex-none"
              >
                {complete ? <Pencil className="h-4 w-4" strokeWidth={2} /> : <Plus className="h-5 w-5" strokeWidth={2} />}
                {complete ? "Update Birth Details" : started ? "Complete Birth Details" : "Add Birth Details"}
              </button>
            )}
            <Link href={REPORT_HREF} className="member-pill-outline h-12 flex-1 px-5 text-[15px] font-semibold xl:flex-none">
              <FileText className="h-[18px] w-[18px]" strokeWidth={1.7} />
              {started ? "View Full Horoscope" : "View Sample Report"}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
