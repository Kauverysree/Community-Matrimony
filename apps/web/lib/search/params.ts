// Member search state <-> URL query string <-> GET /profiles/search params.
// The URL is the source of truth for a search (refresh/back keep it); the
// page only holds an unsubmitted draft of the form on top of it.

export type SearchMode = "basic" | "advanced" | "id";
export type SearchSort = "relevance" | "newest" | "recently_active";

export const NUMBER_FILTERS = ["age_min", "age_max", "height_min", "height_max"] as const;
export const TEXT_FILTERS = [
  "religion",
  "caste",
  "mother_tongue",
  "marital_status",
  "education",
  "occupation",
  "state",
  "district",
  "rasi",
  "nakshatra",
  "keyword",
] as const;

type NumberFilter = (typeof NUMBER_FILTERS)[number];
type TextFilter = (typeof TEXT_FILTERS)[number];

export type SearchFilters = Partial<Record<NumberFilter, number>> & Partial<Record<TextFilter, string>>;

export interface SearchState {
  mode: SearchMode;
  filters: SearchFilters;
  profileCode: string;
  sort: SearchSort;
  page: number;
}

export const SEARCH_PAGE_SIZE = 12;
const SORTS: SearchSort[] = ["relevance", "newest", "recently_active"];
const MODES: SearchMode[] = ["basic", "advanced", "id"];

export const EMPTY_SEARCH: SearchState = { mode: "basic", filters: {}, profileCode: "", sort: "relevance", page: 1 };

function positiveInt(value: string | null): number | undefined {
  if (!value) return undefined;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export function parseSearchParams(params: URLSearchParams): SearchState {
  const filters: SearchFilters = {};
  for (const key of NUMBER_FILTERS) {
    const n = positiveInt(params.get(key));
    if (n !== undefined) filters[key] = n;
  }
  for (const key of TEXT_FILTERS) {
    const v = params.get(key)?.trim();
    if (v) filters[key] = v;
  }
  const mode = params.get("mode") as SearchMode | null;
  const sort = params.get("sort") as SearchSort | null;
  return {
    mode: mode && MODES.includes(mode) ? mode : "basic",
    filters,
    profileCode: params.get("profile_code")?.trim() ?? "",
    sort: sort && SORTS.includes(sort) ? sort : "relevance",
    page: positiveInt(params.get("page")) ?? 1,
  };
}

/** Only non-default values go in the URL, so a plain /dashboard/search is "no filters". */
export function toQueryString(state: SearchState): string {
  const qs = new URLSearchParams();
  if (state.mode !== "basic") qs.set("mode", state.mode);
  if (state.mode === "id") {
    if (state.profileCode.trim()) qs.set("profile_code", state.profileCode.trim());
  } else {
    for (const key of NUMBER_FILTERS) {
      const v = state.filters[key];
      if (v !== undefined && v > 0) qs.set(key, String(v));
    }
    for (const key of TEXT_FILTERS) {
      const v = state.filters[key]?.trim();
      if (v) qs.set(key, v);
    }
    if (state.sort !== "relevance") qs.set("sort", state.sort);
  }
  if (state.page > 1) qs.set("page", String(state.page));
  return qs.toString();
}

/** Query params for GET /profiles/search. Profile type is never sent - the
 *  server always searches the opposite of the viewer's own profile. */
export function toApiParams(state: SearchState, pageSize = SEARCH_PAGE_SIZE): Record<string, string | number> {
  const params: Record<string, string | number> = { page: state.page, page_size: pageSize };
  if (state.mode === "id") {
    params.profile_code = state.profileCode.trim();
    return params;
  }
  for (const key of NUMBER_FILTERS) {
    const v = state.filters[key];
    if (v !== undefined && v > 0) params[key] = v;
  }
  for (const key of TEXT_FILTERS) {
    const v = state.filters[key]?.trim();
    if (v) params[key] = v;
  }
  params.sort = state.sort;
  return params;
}

/** Filters that actually narrow the search (sort and page don't). */
export function countActiveFilters(state: SearchState): number {
  if (state.mode === "id") return state.profileCode.trim() ? 1 : 0;
  const numbers = NUMBER_FILTERS.filter((k) => (state.filters[k] ?? 0) > 0).length;
  const texts = TEXT_FILTERS.filter((k) => !!state.filters[k]?.trim()).length;
  return numbers + texts;
}

/** 150 -> `4'11" (150 cm)`, for the height dropdowns. */
export function formatHeightCm(cm: number): string {
  const totalInches = Math.round(cm / 2.54);
  return `${Math.floor(totalInches / 12)}'${totalInches % 12}" (${cm} cm)`;
}

/** Steps between the smallest and largest value really present, for range dropdowns. */
export function rangeSteps(min: number | null, max: number | null, step: number): number[] {
  if (min === null || max === null || max < min) return [];
  const out: number[] = [];
  for (let v = Math.floor(min / step) * step; v <= max; v += step) out.push(v);
  if (out[out.length - 1] !== max && max % step !== 0) out.push(Math.ceil(max / step) * step);
  return out;
}
