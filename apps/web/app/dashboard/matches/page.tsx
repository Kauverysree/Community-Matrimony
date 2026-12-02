"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  Eye,
  Heart,
  HeartHandshake,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  Users,
  UserSearch,
  X,
  type LucideIcon,
} from "lucide-react";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { MatchListCard, MatchListCardSkeleton } from "@/components/dashboard/MatchListCard";
import { extractApiErrorMessage } from "@/lib/api/client";
import {
  getMutualMatches,
  getMyVisitors,
  getNewMatches,
  getProfilesIViewed,
  getRecentlyJoined,
  getRecommendations,
  type MatchItem,
} from "@/lib/api/discovery";
import { cn } from "@/lib/utils";

const LIST_LIMIT = 48;

// ---------------------------------------------------------------------------
// Lists in the left column. Every one is a discovery endpoint, filtered on the
// server to the opposite profile type and the member's own preferences.
// ---------------------------------------------------------------------------

type ViewKey = "all" | "daily" | "new" | "recently-joined" | "mutual" | "viewed-you" | "viewed-by-you";

interface ViewDef {
  key: ViewKey;
  label: string;
  description: string;
  icon: LucideIcon;
  heading: string;
  empty: string;
  load: () => Promise<{ items: MatchItem[]; preferenceFiltered?: boolean }>;
}

const VIEWS: ViewDef[] = [
  {
    key: "all",
    label: "Your Matches",
    description: "View all the profiles that match your preferences",
    icon: Users,
    heading: "Matches based on your",
    empty: "No matches found for your preferences yet.",
    load: async () => {
      const rec = await getRecommendations(LIST_LIMIT);
      return { items: rec.items, preferenceFiltered: rec.preference_filtered };
    },
  },
  {
    key: "daily",
    label: "Daily Recommendations",
    description: "Today's most compatible profiles",
    icon: Sparkles,
    heading: "Daily recommendations based on your",
    empty: "Check back tomorrow for fresh daily picks.",
    load: async () => {
      const rec = await getRecommendations(12);
      return { items: [...rec.items].sort((a, b) => b.compatibility - a.compatibility), preferenceFiltered: rec.preference_filtered };
    },
  },
  {
    key: "viewed-you",
    label: "Viewed you",
    description: "Matches who have viewed your profile",
    icon: Eye,
    heading: "Members who viewed your profile",
    empty: "No one has viewed your profile yet.",
    load: async () => ({ items: await getMyVisitors(LIST_LIMIT) }),
  },
  {
    key: "viewed-by-you",
    label: "Viewed by you",
    description: "Matches you have viewed",
    icon: UserSearch,
    heading: "Profiles you have viewed",
    empty: "Profiles you open will be listed here.",
    load: async () => ({ items: await getProfilesIViewed(LIST_LIMIT) }),
  },
  {
    key: "mutual",
    label: "Mutual matches",
    description: "Members connected with you through an accepted interest",
    icon: HeartHandshake,
    heading: "Mutual matches",
    empty: "Mutual matches appear once an interest is accepted.",
    load: async () => ({ items: await getMutualMatches(LIST_LIMIT) }),
  },
  {
    key: "new",
    label: "Newly Joined",
    description: "Matches who joined within the last 7 days",
    icon: UserPlus,
    heading: "New matches from the last 7 days",
    empty: "No new matches in the last 7 days.",
    load: async () => ({ items: await getNewMatches("week", LIST_LIMIT) }),
  },
  {
    key: "recently-joined",
    label: "Recently joined",
    description: "The latest approved members",
    icon: Heart,
    heading: "Recently joined members",
    empty: "No recently joined members right now.",
    load: async () => ({ items: await getRecentlyJoined(LIST_LIMIT) }),
  },
];

const GROUPS: { title: string; keys: ViewKey[] }[] = [
  { title: "All Matches", keys: ["all", "daily"] },
  { title: "Based on activity", keys: ["viewed-you", "viewed-by-you", "mutual"] },
  { title: "Recently joined matches", keys: ["new", "recently-joined"] },
];

// ---------------------------------------------------------------------------
// Refining a loaded list: quick chips, the Filter dialog and the Sort dialog.
// Options in the Filter dialog are the values present in the list itself.
// ---------------------------------------------------------------------------

type QuickKey = "photo" | "verified" | "online";
const QUICK: { key: QuickKey; label: string; test: (m: MatchItem) => boolean }[] = [
  { key: "photo", label: "Profiles with photo", test: (m) => Boolean(m.photo_url) },
  { key: "verified", label: "Verified profiles", test: (m) => m.is_selfie_verified },
  { key: "online", label: "Online now", test: (m) => m.is_online },
];

type FilterField = "marital_status" | "mother_tongue" | "religion" | "caste" | "highest_qualification" | "occupation" | "state";
const FILTER_SECTIONS: { title: string; fields: { key: FilterField; label: string }[] }[] = [
  {
    title: "Basic Details",
    fields: [
      { key: "marital_status", label: "Marital Status" },
      { key: "mother_tongue", label: "Mother Tongue" },
    ],
  },
  {
    title: "Religious Details",
    fields: [
      { key: "religion", label: "Religion" },
      { key: "caste", label: "Caste" },
    ],
  },
  {
    title: "Professional Details",
    fields: [
      { key: "highest_qualification", label: "Education" },
      { key: "occupation", label: "Occupation" },
    ],
  },
  { title: "Location Details", fields: [{ key: "state", label: "State" }] },
];

interface Filters {
  ageMin: number | null;
  ageMax: number | null;
  fields: Partial<Record<FilterField, string>>;
}
const NO_FILTERS: Filters = { ageMin: null, ageMax: null, fields: {} };

type SortKey = "relevance" | "last_active" | "date_created";
const SORTS: { key: SortKey; label: string; description: string }[] = [
  { key: "relevance", label: "Relevance", description: "Members who best match your preferences will be shown first" },
  { key: "last_active", label: "Last active", description: "Members who recently logged in will be shown first" },
  { key: "date_created", label: "Date created", description: "Profiles created recently will be shown first" },
];

function applyFilters(items: MatchItem[], filters: Filters, quick: Set<QuickKey>): MatchItem[] {
  return items.filter((m) => {
    if (filters.ageMin !== null && (m.age === null || m.age < filters.ageMin)) return false;
    if (filters.ageMax !== null && (m.age === null || m.age > filters.ageMax)) return false;
    for (const [key, value] of Object.entries(filters.fields) as [FilterField, string][]) {
      if (value && m[key] !== value) return false;
    }
    return QUICK.every((q) => !quick.has(q.key) || q.test(m));
  });
}

function sortItems(items: MatchItem[], sort: SortKey): MatchItem[] {
  const time = (iso: string | null) => (iso ? new Date(iso).getTime() : 0);
  const copy = [...items];
  if (sort === "last_active") copy.sort((a, b) => Number(b.is_online) - Number(a.is_online) || time(b.last_active_at) - time(a.last_active_at));
  if (sort === "date_created") copy.sort((a, b) => time(b.created_at) - time(a.created_at));
  return copy;
}

function activeFilterCount(filters: Filters): number {
  return (filters.ageMin !== null ? 1 : 0) + (filters.ageMax !== null ? 1 : 0) + Object.values(filters.fields).filter(Boolean).length;
}

const CHIP = "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[14px] transition-colors";
const SELECT = "h-10 w-full rounded-lg border border-member-line bg-white px-3 text-[14px] text-member-ink focus:border-wed-rose focus:outline-none focus:ring-2 focus:ring-wed-blush";

function FilterDialog({
  open,
  onClose,
  items,
  value,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  items: MatchItem[];
  value: Filters;
  onApply: (filters: Filters) => void;
}) {
  const [draft, setDraft] = React.useState<Filters>(value);
  const [prevOpen, setPrevOpen] = React.useState(open);
  // Start from the applied filters every time the dialog opens.
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setDraft(value);
  }

  const ages = items.map((m) => m.age).filter((a): a is number => a !== null);
  const ageOptions = ages.length ? Array.from({ length: Math.max(...ages) - Math.min(...ages) + 1 }, (_, i) => Math.min(...ages) + i) : [];
  const optionsFor = (key: FilterField) => Array.from(new Set(items.map((m) => m[key]).filter((v): v is string => Boolean(v)))).sort();
  const preview = applyFilters(items, draft, new Set()).length;
  const setField = (key: FilterField, v: string) => setDraft((d) => ({ ...d, fields: { ...d.fields, [key]: v || undefined } }));

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl overflow-hidden border-member-line bg-white p-0">
        <div className="flex items-center gap-3 border-b border-member-line px-6 py-4">
          <button type="button" onClick={onClose} aria-label="Close filter" className="text-member-ink hover:text-wed-fuchsia">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h2 className="text-[19px] font-medium text-member-ink">Filter</h2>
        </div>

        <div className="max-h-[60vh] overflow-y-auto">
          <h3 className="bg-wed-blush/60 px-6 py-3 text-[16px] font-semibold text-member-ink">Basic Details</h3>
          <div className="grid items-center gap-x-6 gap-y-4 px-6 py-4 sm:grid-cols-[180px_1fr]">
            <span className="text-[14px] text-member-ink">Age</span>
            <div className="flex items-center gap-3">
              <select className={SELECT} aria-label="Minimum age" value={draft.ageMin ?? ""} onChange={(e) => setDraft((d) => ({ ...d, ageMin: e.target.value ? Number(e.target.value) : null }))}>
                <option value="">Any</option>
                {ageOptions.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <span className="text-[13px] text-member-muted">to</span>
              <select className={SELECT} aria-label="Maximum age" value={draft.ageMax ?? ""} onChange={(e) => setDraft((d) => ({ ...d, ageMax: e.target.value ? Number(e.target.value) : null }))}>
                <option value="">Any</option>
                {ageOptions.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            {FILTER_SECTIONS[0].fields.map((f) => (
              <FilterRow key={f.key} label={f.label} value={draft.fields[f.key] ?? ""} options={optionsFor(f.key)} onChange={(v) => setField(f.key, v)} />
            ))}
          </div>

          {FILTER_SECTIONS.slice(1).map((section) => (
            <React.Fragment key={section.title}>
              <h3 className="bg-wed-blush/60 px-6 py-3 text-[16px] font-semibold text-member-ink">{section.title}</h3>
              <div className="grid items-center gap-x-6 gap-y-4 px-6 py-4 sm:grid-cols-[180px_1fr]">
                {section.fields.map((f) => (
                  <FilterRow key={f.key} label={f.label} value={draft.fields[f.key] ?? ""} options={optionsFor(f.key)} onChange={(v) => setField(f.key, v)} />
                ))}
              </div>
            </React.Fragment>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 border-t border-member-line px-6 py-4">
          <button type="button" onClick={() => setDraft(NO_FILTERS)} className="text-[14px] font-medium text-member-muted hover:text-wed-fuchsia">
            Clear all
          </button>
          <span className="text-[15px] text-member-ink">
            {preview} {preview === 1 ? "match" : "matches"}
          </span>
          <button
            type="button"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            className="h-10 rounded-full bg-wed-fuchsia px-6 text-[14px] font-semibold text-white hover:brightness-110"
          >
            Show matches
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FilterRow({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <>
      <span className="text-[14px] text-member-ink">{label}</span>
      <select className={SELECT} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Any</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </>
  );
}

function SortDialog({ open, onClose, value, onApply }: { open: boolean; onClose: () => void; value: SortKey; onApply: (s: SortKey) => void }) {
  const [draft, setDraft] = React.useState<SortKey>(value);
  const [prevOpen, setPrevOpen] = React.useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setDraft(value);
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md border-member-line bg-white p-6">
        <div className="flex items-center justify-between border-b border-member-line pb-4">
          <h2 className="text-[19px] font-semibold text-member-ink">Sort matches by:</h2>
          <button type="button" onClick={onClose} aria-label="Close sort" className="text-member-ink hover:text-wed-fuchsia">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex flex-col gap-1 border-b border-member-line py-3" role="radiogroup" aria-label="Sort matches by">
          {SORTS.map((s) => (
            <label key={s.key} className="flex cursor-pointer items-start justify-between gap-4 rounded-lg py-2.5">
              <span>
                <span className="block text-[16px] font-medium text-member-ink">{s.label}</span>
                <span className="block text-[13px] text-member-ink/75">{s.description}</span>
              </span>
              <input type="radio" name="sort" checked={draft === s.key} onChange={() => setDraft(s.key)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--wed-fuchsia)]" />
            </label>
          ))}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-4">
          <button type="button" onClick={() => setDraft("relevance")} className="h-10 rounded-full border border-wed-fuchsia text-[14px] font-medium text-wed-fuchsia hover:bg-wed-blush">
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            className="h-10 rounded-full bg-wed-fuchsia text-[14px] font-semibold text-white hover:brightness-110"
          >
            Apply
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------

export default function MatchesPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex justify-center py-20">
          <Loader2 className="h-5 w-5 animate-spin text-wed-rose" />
        </div>
      }
    >
      <MatchesPageInner />
    </React.Suspense>
  );
}

function MatchesPageInner() {
  const searchParams = useSearchParams();
  const viewParam = searchParams.get("view");
  const view = VIEWS.find((v) => v.key === viewParam) ?? VIEWS[0];

  const [result, setResult] = React.useState<{ key: ViewKey; items: MatchItem[]; preferenceFiltered: boolean } | null>(null);
  const [error, setError] = React.useState<{ key: ViewKey; message: string } | null>(null);
  const [filters, setFilters] = React.useState<Filters>(NO_FILTERS);
  const [quick, setQuick] = React.useState<Set<QuickKey>>(new Set());
  const [sort, setSort] = React.useState<SortKey>("relevance");
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [sortOpen, setSortOpen] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    view
      .load()
      .then(({ items, preferenceFiltered }) => {
        if (!cancelled) setResult({ key: view.key, items, preferenceFiltered: preferenceFiltered ?? true });
      })
      .catch((err) => {
        if (!cancelled) setError({ key: view.key, message: extractApiErrorMessage(err, "Could not load your matches") });
      });
    return () => {
      cancelled = true;
    };
  }, [view]);

  const loaded = result?.key === view.key ? result : null;
  const loadError = error?.key === view.key ? error.message : null;
  const items = loaded?.items ?? [];
  const shown = sortItems(applyFilters(items, filters, quick), sort);
  const filterCount = activeFilterCount(filters);
  const toggleQuick = (key: QuickKey) =>
    setQuick((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      {/* Lists: a column on desktop, a scrolling row of chips on phones. */}
      <aside className="member-card hidden overflow-hidden lg:sticky lg:top-[92px] lg:block">
        {GROUPS.map((group) => (
          <div key={group.title} className="border-b border-member-line pb-1 last:border-b-0">
            <h2 className="px-5 pb-2 pt-4 text-[17px] font-semibold text-member-ink">{group.title}</h2>
            {group.keys.map((key) => {
              const v = VIEWS.find((x) => x.key === key)!;
              const active = v.key === view.key;
              return (
                <Link
                  key={v.key}
                  href={v.key === "all" ? "/dashboard/matches" : `/dashboard/matches?view=${v.key}`}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex items-start gap-3 px-5 py-3 transition-colors", active ? "bg-wed-blush/70" : "hover:bg-wed-blush/40")}
                >
                  <v.icon className={cn("mt-0.5 h-[18px] w-[18px] shrink-0", active ? "text-wed-fuchsia" : "text-member-muted")} strokeWidth={1.7} />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-[14.5px] font-semibold", active ? "text-wed-fuchsia" : "text-member-ink")}>{v.label}</span>
                    <span className="block text-[12.5px] leading-snug text-member-ink/75">{v.description}</span>
                  </span>
                  <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-member-muted" />
                </Link>
              );
            })}
          </div>
        ))}
      </aside>

      <div className="flex min-w-0 flex-col gap-4">
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden" aria-label="Match lists">
          {VIEWS.map((v) => (
            <Link
              key={v.key}
              href={v.key === "all" ? "/dashboard/matches" : `/dashboard/matches?view=${v.key}`}
              className={cn(CHIP, "h-9 text-[13px]", v.key === view.key ? "border-wed-fuchsia bg-wed-blush font-semibold text-wed-fuchsia" : "border-member-line bg-white text-member-ink")}
            >
              {v.label}
            </Link>
          ))}
        </nav>

        <h1 className="text-[22px] font-semibold text-member-ink">
          {loaded ? `${shown.length.toLocaleString()} ` : ""}
          {view.key === "all" || view.key === "daily" ? (
            <>
              {loaded && shown.length === 1 ? view.heading.replace("Matches", "Match") : view.heading}{" "}
              <Link href="/dashboard/my-profile" className="text-wed-fuchsia underline underline-offset-4">
                preferences
              </Link>
            </>
          ) : (
            view.heading
          )}
        </h1>

        <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
          <button type="button" onClick={() => setFilterOpen(true)} className={cn(CHIP, filterCount ? "border-wed-fuchsia text-wed-fuchsia" : "border-member-line bg-white text-member-ink hover:border-wed-rose")}>
            <SlidersHorizontal className="h-4 w-4" /> Filter{filterCount ? ` (${filterCount})` : ""}
          </button>
          <button type="button" onClick={() => setSortOpen(true)} className={cn(CHIP, "border-member-line bg-white text-member-ink hover:border-wed-rose")}>
            Sort by: {SORTS.find((s) => s.key === sort)?.label}
          </button>
          <span className="hidden w-px self-stretch bg-member-line sm:block" aria-hidden="true" />
          {QUICK.map((q) => (
            <button
              key={q.key}
              type="button"
              aria-pressed={quick.has(q.key)}
              onClick={() => toggleQuick(q.key)}
              className={cn(CHIP, quick.has(q.key) ? "border-wed-fuchsia bg-wed-blush font-semibold text-wed-fuchsia" : "border-member-line bg-white text-member-ink hover:border-wed-rose")}
            >
              {q.label}
            </button>
          ))}
        </div>

        {loaded && !loaded.preferenceFiltered && (
          <p className="text-[13px] text-member-muted">
            Showing all approved members because no partner preferences are set yet - add them on My Profile to refine your matches.
          </p>
        )}

        {loadError ? (
          <EmptyState icon={Heart} title="Matches unavailable" description={loadError} />
        ) : !loaded ? (
          <div className="flex flex-col gap-4">
            {[0, 1, 2].map((i) => (
              <MatchListCardSkeleton key={i} />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <EmptyState icon={Heart} title="Nothing here yet" description={items.length ? "No profiles match these filters. Clear a filter to see more." : view.empty} />
        ) : (
          <div className="flex flex-col gap-4">
            {shown.map((m) => (
              <MatchListCard key={m.id} match={m} />
            ))}
          </div>
        )}
      </div>

      <FilterDialog open={filterOpen} onClose={() => setFilterOpen(false)} items={items} value={filters} onApply={setFilters} />
      <SortDialog open={sortOpen} onClose={() => setSortOpen(false)} value={sort} onApply={setSort} />
    </div>
  );
}
