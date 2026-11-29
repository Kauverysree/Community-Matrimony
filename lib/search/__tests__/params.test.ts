import { describe, expect, it } from "vitest";

import {
  EMPTY_SEARCH,
  countActiveFilters,
  formatHeightCm,
  parseSearchParams,
  rangeSteps,
  toApiParams,
  toQueryString,
  type SearchState,
} from "@/lib/search/params";

const state = (patch: Partial<SearchState>): SearchState => ({ ...EMPTY_SEARCH, ...patch });

describe("search params <-> query string", () => {
  it("an empty search is an empty query string", () => {
    expect(toQueryString(EMPTY_SEARCH)).toBe("");
  });

  it("writes only non-empty filters, non-default sort and page > 1", () => {
    const qs = toQueryString(
      state({
        mode: "advanced",
        filters: { age_min: 25, age_max: 30, religion: "Hindu", state: " ", keyword: "  Karthik " },
        sort: "newest",
        page: 3,
      }),
    );
    expect(new URLSearchParams(qs)).toEqual(
      new URLSearchParams({ mode: "advanced", age_min: "25", age_max: "30", religion: "Hindu", keyword: "Karthik", sort: "newest", page: "3" }),
    );
  });

  it("round-trips through the URL", () => {
    const original = state({
      mode: "advanced",
      filters: { height_min: 160, district: "Erode", nakshatra: "Bharani" },
      sort: "recently_active",
      page: 2,
    });
    expect(parseSearchParams(new URLSearchParams(toQueryString(original)))).toEqual(original);
  });

  it("By ID mode only carries the profile code", () => {
    const qs = toQueryString(state({ mode: "id", profileCode: " CMGDEMO001 ", filters: { religion: "Hindu" } }));
    expect(qs).toBe("mode=id&profile_code=CMGDEMO001");
  });

  it("ignores junk values from a hand-edited URL", () => {
    const parsed = parseSearchParams(new URLSearchParams("mode=hack&sort=price&page=-4&age_min=abc&religion=%20%20"));
    expect(parsed).toEqual(EMPTY_SEARCH);
  });

  it("never sends a profile type to the API", () => {
    const parsed = parseSearchParams(new URLSearchParams("profile_type=bride&religion=Hindu"));
    const params = toApiParams(parsed);
    expect(params).not.toHaveProperty("profile_type");
    expect(params).toEqual({ page: 1, page_size: 12, religion: "Hindu", sort: "relevance" });
  });

  it("API params for By ID are just the code + paging", () => {
    expect(toApiParams(state({ mode: "id", profileCode: "cmb1", filters: { religion: "Hindu" } }), 1)).toEqual({
      page: 1,
      page_size: 1,
      profile_code: "cmb1",
    });
  });

  it("counts active filters (not sort/page)", () => {
    expect(countActiveFilters(EMPTY_SEARCH)).toBe(0);
    expect(countActiveFilters(state({ filters: { age_min: 25, age_max: 30, religion: "Hindu", state: "" }, sort: "newest", page: 4 }))).toBe(3);
    expect(countActiveFilters(state({ mode: "id", profileCode: "X1", filters: { religion: "Hindu" } }))).toBe(1);
  });
});

describe("range helpers", () => {
  it("formats heights", () => {
    expect(formatHeightCm(175)).toBe(`5'9" (175 cm)`);
    expect(formatHeightCm(150)).toBe(`4'11" (150 cm)`);
  });

  it("builds steps covering the real min..max", () => {
    expect(rangeSteps(24, 27, 1)).toEqual([24, 25, 26, 27]);
    expect(rangeSteps(162, 177, 5)).toEqual([160, 165, 170, 175, 180]);
    expect(rangeSteps(null, 180, 5)).toEqual([]);
  });
});
