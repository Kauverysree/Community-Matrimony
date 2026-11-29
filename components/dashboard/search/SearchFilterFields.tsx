"use client";

import type { SearchOptions } from "@/lib/api/discovery";
import { formatHeightCm, rangeSteps, type SearchFilters } from "@/lib/search/params";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

type TextKey = "religion" | "caste" | "mother_tongue" | "marital_status" | "education" | "occupation" | "state" | "district" | "rasi" | "nakshatra";

export function FilterSelect({
  id,
  label,
  value,
  values,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  value: string | undefined;
  values: string[];
  onChange: (value: string | undefined) => void;
  disabled?: boolean;
}) {
  // Keep a value that came from the URL selectable even if it's no longer
  // among the live options, so the form never silently drops a filter.
  const all = value && !values.some((v) => v.toLowerCase() === value.toLowerCase()) ? [value, ...values] : values;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)} disabled={disabled}>
        <option value="">Any</option>
        {all.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </Select>
    </div>
  );
}

export function RangeSelect({
  id,
  label,
  min,
  max,
  steps,
  format = String,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  min: number | undefined;
  max: number | undefined;
  steps: number[];
  format?: (v: number) => string;
  onChange: (min: number | undefined, max: number | undefined) => void;
  disabled?: boolean;
}) {
  const withValue = (list: number[], v: number | undefined) => (v && !list.includes(v) ? [...list, v].sort((a, b) => a - b) : list);
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={`${id}-min`}>{label}</Label>
      <div className="flex items-center gap-2">
        <Select
          id={`${id}-min`}
          aria-label={`${label} from`}
          value={min ?? ""}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined, max)}
        >
          <option value="">From</option>
          {withValue(steps, min).map((v) => (
            <option key={v} value={v} disabled={max !== undefined && v > max}>
              {format(v)}
            </option>
          ))}
        </Select>
        <span className="text-xs text-zinc-400">to</span>
        <Select
          id={`${id}-max`}
          aria-label={`${label} to`}
          value={max ?? ""}
          disabled={disabled}
          onChange={(e) => onChange(min, e.target.value ? Number(e.target.value) : undefined)}
        >
          <option value="">To</option>
          {withValue(steps, max).map((v) => (
            <option key={v} value={v} disabled={min !== undefined && v < min}>
              {format(v)}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}

export function ageSteps(options: SearchOptions | null): number[] {
  return options ? rangeSteps(options.age.min, options.age.max, 1) : [];
}

export function heightSteps(options: SearchOptions | null): number[] {
  return options ? rangeSteps(options.height_cm.min, options.height_cm.max, 5) : [];
}

const TEXT_FIELDS: Array<{ key: TextKey; label: string }> = [
  { key: "religion", label: "Religion" },
  { key: "caste", label: "Caste / Community" },
  { key: "mother_tongue", label: "Mother Tongue" },
  { key: "marital_status", label: "Marital Status" },
  { key: "education", label: "Education" },
  { key: "occupation", label: "Profession" },
  { key: "state", label: "State" },
  { key: "district", label: "City / District" },
  { key: "rasi", label: "Rasi" },
  { key: "nakshatra", label: "Star / Nakshatra" },
];

/** The full filter set, every dropdown fed by GET /profiles/search/options. */
export function AdvancedFilterFields({
  idPrefix,
  filters,
  options,
  onChange,
}: {
  idPrefix: string;
  filters: SearchFilters;
  options: SearchOptions | null;
  onChange: (next: SearchFilters) => void;
}) {
  const set = (patch: SearchFilters) => onChange({ ...filters, ...patch });
  return (
    <>
      <RangeSelect
        id={`${idPrefix}-age`}
        label="Age"
        min={filters.age_min}
        max={filters.age_max}
        steps={ageSteps(options)}
        format={(v) => `${v} yrs`}
        onChange={(age_min, age_max) => set({ age_min, age_max })}
        disabled={!options}
      />
      <RangeSelect
        id={`${idPrefix}-height`}
        label="Height"
        min={filters.height_min}
        max={filters.height_max}
        steps={heightSteps(options)}
        format={formatHeightCm}
        onChange={(height_min, height_max) => set({ height_min, height_max })}
        disabled={!options}
      />
      {TEXT_FIELDS.map((f) => (
        <FilterSelect
          key={f.key}
          id={`${idPrefix}-${f.key}`}
          label={f.label}
          value={filters[f.key]}
          values={options?.[f.key] ?? []}
          onChange={(v) => set({ [f.key]: v })}
          disabled={!options}
        />
      ))}
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-keyword`}>Name or profession</Label>
        <Input
          id={`${idPrefix}-keyword`}
          placeholder="e.g. Karthik, Engineer"
          value={filters.keyword ?? ""}
          maxLength={100}
          onChange={(e) => set({ keyword: e.target.value || undefined })}
        />
      </div>
    </>
  );
}
