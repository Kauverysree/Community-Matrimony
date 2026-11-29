"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { AdvancedFilterFields } from "@/components/dashboard/search/SearchFilterFields";
import { getSearchOptions, type SearchOptions } from "@/lib/api/discovery";
import { EMPTY_SEARCH, countActiveFilters, toQueryString, type SearchFilters } from "@/lib/search/params";

/** Dashboard "Search Partner" sheet - the same filters as Search › Advanced,
 *  fed by GET /profiles/search/options; Search opens the results there. */
export function SearchFiltersPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [filters, setFilters] = useState<SearchFilters>({});
  const [options, setOptions] = useState<SearchOptions | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || options) return;
    getSearchOptions()
      .then(setOptions)
      .catch(() => setError("Could not load the filter options."));
  }, [open, options]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const state = { ...EMPTY_SEARCH, mode: "advanced" as const, filters };
    onOpenChange(false);
    router.push(`/dashboard/search?${toQueryString(state)}`);
  };

  const active = countActiveFilters({ ...EMPTY_SEARCH, filters });

  return (
    <Sheet open={open} onOpenChange={onOpenChange} side="right" className="w-full max-w-md border-wed-rose/30 bg-white text-wed-brown sm:w-[420px]">
      <form onSubmit={submit} className="flex h-full flex-col overflow-y-auto p-6">
        <h2 className="text-xl text-wed-mulberry">Search Partner</h2>
        <p className="mt-1 text-xs text-zinc-500">Narrow down matches using detailed preferences</p>
        {error && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:[&>*:nth-child(-n+2)]:col-span-2">
          <AdvancedFilterFields idPrefix="panel" filters={filters} options={options} onChange={setFilters} />
        </div>

        <div className="mt-6 flex gap-2">
          <Button type="submit" className="flex-1">
            <Search className="h-4 w-4" /> Search{active > 0 ? ` (${active} filter${active === 1 ? "" : "s"})` : ""}
          </Button>
          {active > 0 && (
            <Button type="button" variant="outline" onClick={() => setFilters({})}>
              Reset
            </Button>
          )}
        </div>
      </form>
    </Sheet>
  );
}
