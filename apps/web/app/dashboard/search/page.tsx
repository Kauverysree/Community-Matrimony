"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, IdCard, Loader2, RotateCcw, Search as SearchIcon, SlidersHorizontal, Users } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { MatchCard, MatchCardSkeleton, MATCH_GRID_CLASS } from "@/components/dashboard/MatchCard";
import { InterestActionButton } from "@/components/dashboard/InterestActionButton";
import { SendInterestDialog, type InterestRecipient } from "@/components/dashboard/SendInterestDialog";
import { AdvancedFilterFields, FilterSelect, RangeSelect, ageSteps } from "@/components/dashboard/search/SearchFilterFields";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { extractApiErrorMessage } from "@/lib/api/client";
import { getSearchOptions, searchProfiles, type MatchItem, type SearchOptions, type SearchResponse } from "@/lib/api/discovery";
import {
  EMPTY_SEARCH,
  countActiveFilters,
  parseSearchParams,
  toApiParams,
  toQueryString,
  type SearchMode,
  type SearchSort,
  type SearchState,
} from "@/lib/search/params";

const PRIMARY_BTN = "w-full sm:w-auto";

export default function SearchPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex justify-center py-20">
          <Loader2 className="h-5 w-5 animate-spin text-wed-rose" />
        </div>
      }
    >
      <SearchPageInner />
    </React.Suspense>
  );
}

function SearchPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  // The URL is the applied search; `draft` is the form being edited.
  const applied = React.useMemo(() => parseSearchParams(new URLSearchParams(queryString)), [queryString]);
  const [draft, setDraft] = React.useState<SearchState>(applied);
  // Back/forward or a pushed search replaces the form with what's applied.
  const [draftSource, setDraftSource] = React.useState(applied);
  if (draftSource !== applied) {
    setDraftSource(applied);
    setDraft(applied);
  }

  const [options, setOptions] = React.useState<SearchOptions | null>(null);
  const [optionsError, setOptionsError] = React.useState<string | null>(null);
  React.useEffect(() => {
    getSearchOptions()
      .then(setOptions)
      .catch((err) => setOptionsError(extractApiErrorMessage(err, "Could not load the filter options")));
  }, []);

  // Each response is tagged with the request it answers, so "loading" is
  // simply "the latest response isn't for the current request yet".
  const [reloadToken, setReloadToken] = React.useState(0);
  const requestKey = `${queryString}#${reloadToken}`;
  const [response, setResponse] = React.useState<{ key: string; data: SearchResponse | null; error: string | null } | null>(null);
  const needsCode = applied.mode === "id" && !applied.profileCode;

  React.useEffect(() => {
    if (needsCode) return;
    let cancelled = false;
    searchProfiles(toApiParams(applied))
      .then((data) => !cancelled && setResponse({ key: requestKey, data, error: null }))
      .catch(
        (err) => !cancelled && setResponse({ key: requestKey, data: null, error: extractApiErrorMessage(err, "Search failed - please try again") }),
      );
    return () => {
      cancelled = true;
    };
  }, [applied, needsCode, requestKey]);

  const current = response?.key === requestKey ? response : null;
  const loading = !needsCode && !current;
  const result = needsCode ? null : (current?.data ?? null);
  const error = current?.error ?? null;
  const setResult = (update: (prev: SearchResponse) => SearchResponse) =>
    setResponse((prev) => (prev?.data ? { ...prev, data: update(prev.data) } : prev));

  const go = (next: SearchState) => {
    const qs = toQueryString(next);
    router.push(qs ? `/dashboard/search?${qs}` : "/dashboard/search", { scroll: false });
  };
  const run = (e?: React.FormEvent) => {
    e?.preventDefault();
    go({ ...draft, page: 1 });
  };
  const switchMode = (mode: string) => go({ ...applied, mode: mode as SearchMode, page: 1 });

  const [recipient, setRecipient] = React.useState<InterestRecipient | null>(null);
  const onInterestSent = (profileId: string, interestId: string) =>
    setResult((prev) => ({
      ...prev,
      items: prev.items.map((m) =>
        m.id === profileId ? { ...m, interest_status: "pending", interest_direction: "sent", interest_id: interestId } : m,
      ),
    }));

  const activeFilters = countActiveFilters(applied);
  const setFilters = (filters: SearchState["filters"]) => setDraft((d) => ({ ...d, filters }));

  return (
    <>
      <ModuleHeader icon={SearchIcon} title="Search" description="Find your ideal match with basic, advanced, or profile ID search." />

      <StatTileRow>
        <StatTile icon={SearchIcon} label="Results" value={loading || !result ? "-" : result.total} />
        <StatTile icon={SlidersHorizontal} label="Active Filters" value={activeFilters} />
        <StatTile icon={Users} label="Total Profiles" value={options ? options.total_profiles : "-"} />
      </StatTileRow>

      {optionsError && <p className="rounded-xl bg-rose-50 px-4 py-2 text-xs text-rose-700">{optionsError}</p>}

      <Tabs value={applied.mode} onValueChange={switchMode}>
        <TabsList>
          <TabsTrigger value="basic">Basic Search</TabsTrigger>
          <TabsTrigger value="advanced">Advanced Search</TabsTrigger>
          <TabsTrigger value="id">Search by ID</TabsTrigger>
        </TabsList>

        <TabsContent value="basic">
          <Card className="border-wed-rose/30">
            <CardContent className="p-4 sm:p-6">
              <form onSubmit={run} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <RangeSelect
                  id="basic-age"
                  label="Age Range"
                  min={draft.filters.age_min}
                  max={draft.filters.age_max}
                  steps={ageSteps(options)}
                  format={(v) => `${v} yrs`}
                  onChange={(age_min, age_max) => setFilters({ ...draft.filters, age_min, age_max })}
                  disabled={!options}
                />
                <FilterSelect id="basic-religion" label="Religion" value={draft.filters.religion} values={options?.religion ?? []}
                  onChange={(religion) => setFilters({ ...draft.filters, religion })} disabled={!options} />
                <FilterSelect id="basic-mother-tongue" label="Mother Tongue" value={draft.filters.mother_tongue} values={options?.mother_tongue ?? []}
                  onChange={(mother_tongue) => setFilters({ ...draft.filters, mother_tongue })} disabled={!options} />
                <FilterSelect id="basic-state" label="State" value={draft.filters.state} values={options?.state ?? []}
                  onChange={(state) => setFilters({ ...draft.filters, state })} disabled={!options} />
                <FilterSelect id="basic-district" label="City / District" value={draft.filters.district} values={options?.district ?? []}
                  onChange={(district) => setFilters({ ...draft.filters, district })} disabled={!options} />
                <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row lg:col-span-5">
                  <Button type="submit" className={PRIMARY_BTN}>
                    <SearchIcon className="h-4 w-4" /> Search Profiles
                  </Button>
                  {activeFilters > 0 && (
                    <Button type="button" variant="outline" className={PRIMARY_BTN} onClick={() => go({ ...EMPTY_SEARCH })}>
                      <RotateCcw className="h-4 w-4" /> Clear
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="advanced">
          <Card className="border-wed-rose/30">
            <CardContent className="p-4 sm:p-6">
              <form onSubmit={run} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <AdvancedFilterFields idPrefix="adv" filters={draft.filters} options={options} onChange={setFilters} />
                <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row lg:col-span-3">
                  <Button type="submit" className={PRIMARY_BTN}>
                    <SlidersHorizontal className="h-4 w-4" /> Apply Filters
                  </Button>
                  <Button type="button" variant="outline" className={PRIMARY_BTN} onClick={() => go({ ...EMPTY_SEARCH, mode: "advanced" })}>
                    <RotateCcw className="h-4 w-4" /> Reset
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="id">
          <Card className="border-wed-rose/30">
            <CardContent className="p-4 sm:p-6">
              <form onSubmit={run} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="profile-id">Profile ID</Label>
                  <Input
                    id="profile-id"
                    placeholder="e.g. CMGDEMO001"
                    value={draft.profileCode}
                    maxLength={40}
                    onChange={(e) => setDraft((d) => ({ ...d, profileCode: e.target.value }))}
                  />
                </div>
                <Button type="submit" className={PRIMARY_BTN} disabled={!draft.profileCode.trim()}>
                  <IdCard className="h-4 w-4" /> Find Profile
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <section aria-label="Search results" className="flex flex-col gap-3">
        {!needsCode && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-zinc-500">
              {loading || !result ? "Searching…" : `${result.total} profile${result.total === 1 ? "" : "s"} found`}
            </p>
            {applied.mode !== "id" && (
              <label className="flex items-center gap-2 text-xs text-zinc-500">
                Sort by
                <Select
                  aria-label="Sort results"
                  className="h-9 w-44"
                  value={applied.sort}
                  onChange={(e) => go({ ...applied, sort: e.target.value as SearchSort, page: 1 })}
                >
                  <option value="relevance">Best match</option>
                  <option value="newest">Newest first</option>
                  <option value="recently_active">Recently active</option>
                </Select>
              </label>
            )}
          </div>
        )}

        <SearchResults
          state={applied}
          needsCode={needsCode}
          loading={loading}
          error={error}
          result={result}
          onRetry={() => setReloadToken((n) => n + 1)}
          onSend={(m) => setRecipient({ id: m.id, name: m.name })}
          onPage={(page) => go({ ...applied, page })}
        />
      </section>

      <SendInterestDialog
        recipient={recipient}
        open={recipient !== null}
        onOpenChange={(open) => !open && setRecipient(null)}
        onSent={(interest) => onInterestSent(interest.receiver_profile_id, interest.id)}
      />
    </>
  );
}

function SearchResults({
  state,
  needsCode,
  loading,
  error,
  result,
  onRetry,
  onSend,
  onPage,
}: {
  state: SearchState;
  needsCode: boolean;
  loading: boolean;
  error: string | null;
  result: SearchResponse | null;
  onRetry: () => void;
  onSend: (m: MatchItem) => void;
  onPage: (page: number) => void;
}) {
  if (needsCode) {
    return <EmptyState icon={IdCard} title="Search by Profile ID" description="Enter a member's profile ID (e.g. CMGDEMO001) to find them directly." />;
  }
  if (loading) {
    return (
      <div className={MATCH_GRID_CLASS}>
        {Array.from({ length: state.mode === "id" ? 1 : 6 }, (_, i) => (
          <MatchCardSkeleton key={i} />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <Card className="border-wed-rose/30">
        <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
          <p className="text-sm text-rose-700">{error}</p>
          <Button variant="outline" onClick={onRetry}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }
  if (!result || result.items.length === 0) {
    return state.mode === "id" ? (
      <EmptyState icon={IdCard} title="No matching profile" description={`No profile you can view has the ID "${state.profileCode}".`} />
    ) : (
      <EmptyState icon={SearchIcon} title="No profiles match these filters" description="Try widening the age range or removing a filter." />
    );
  }
  const pageCount = Math.max(1, Math.ceil(result.total / result.page_size));
  return (
    <>
      <div className={MATCH_GRID_CLASS}>
        {result.items.map((m) => (
          <MatchCard key={m.id} match={m} action={<InterestActionButton match={m} onSend={onSend} />} />
        ))}
      </div>
      {pageCount > 1 && <Pager page={result.page} pageSize={result.page_size} pageCount={pageCount} total={result.total} onPage={onPage} />}
    </>
  );
}

function Pager({
  page,
  pageSize,
  pageCount,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  pageCount: number;
  total: number;
  onPage: (p: number) => void;
}) {
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  return (
    <nav aria-label="Search pages" className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
      <p className="text-xs text-zinc-500">
        Showing <span className="font-semibold text-wed-mulberry">{start}–{end}</span> of <span className="font-semibold text-wed-mulberry">{total}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-xs text-zinc-600">
          Page {page} of {pageCount}
        </span>
        <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => onPage(page + 1)} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </nav>
  );
}
