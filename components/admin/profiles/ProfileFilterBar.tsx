"use client";

import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface ProfileFilters {
  community: string;
  religion: string;
  state: string;
  education: string;
  occupation: string;
  subscription: string;
  verification: string;
  status: string;
  minAge: string;
  maxAge: string;
}

export const EMPTY_FILTERS: ProfileFilters = {
  community: "",
  religion: "",
  state: "",
  education: "",
  occupation: "",
  subscription: "",
  verification: "",
  status: "",
  minAge: "",
  maxAge: "",
};

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <Label className="text-xs font-medium text-zinc-500">{label}</Label>
      {children}
    </div>
  );
}

export function ProfileFilterBar({
  filters,
  onChange,
  options,
}: {
  filters: ProfileFilters;
  onChange: (filters: ProfileFilters) => void;
  options: { communities: string[]; religions: string[]; states: string[]; education: string[]; occupations: string[] };
}) {
  const set = (key: keyof ProfileFilters, value: string) => onChange({ ...filters, [key]: value });

  return (
    <div className="grid grid-cols-2 gap-3 rounded-xl border border-admin-border bg-admin-surface-2/50 p-4 sm:grid-cols-3 lg:grid-cols-5">
      <FilterField label="Community">
        <Select value={filters.community} onChange={(e) => set("community", e.target.value)}>
          <option value="">All Communities</option>
          {options.communities.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
      </FilterField>
      <FilterField label="Religion">
        <Select value={filters.religion} onChange={(e) => set("religion", e.target.value)}>
          <option value="">All Religions</option>
          {options.religions.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </Select>
      </FilterField>
      <FilterField label="State">
        <Select value={filters.state} onChange={(e) => set("state", e.target.value)}>
          <option value="">All States</option>
          {options.states.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
      </FilterField>
      <FilterField label="Education">
        <Select value={filters.education} onChange={(e) => set("education", e.target.value)}>
          <option value="">All Education</option>
          {options.education.map((e) => (
            <option key={e} value={e}>{e}</option>
          ))}
        </Select>
      </FilterField>
      <FilterField label="Occupation">
        <Select value={filters.occupation} onChange={(e) => set("occupation", e.target.value)}>
          <option value="">All Occupations</option>
          {options.occupations.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </Select>
      </FilterField>
      <FilterField label="Subscription">
        <Select value={filters.subscription} onChange={(e) => set("subscription", e.target.value)}>
          <option value="">All Plans</option>
          {["Free", "Silver", "Gold", "Diamond", "VIP"].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
      </FilterField>
      <FilterField label="Verified">
        <Select value={filters.verification} onChange={(e) => set("verification", e.target.value)}>
          <option value="">All</option>
          <option value="verified">Verified</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
        </Select>
      </FilterField>
      <FilterField label="Active">
        <Select value={filters.status} onChange={(e) => set("status", e.target.value)}>
          <option value="">All</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
          <option value="pending_approval">Pending Approval</option>
        </Select>
      </FilterField>
      <FilterField label="Min Age">
        <Input type="number" min={18} value={filters.minAge} onChange={(e) => set("minAge", e.target.value)} placeholder="18" />
      </FilterField>
      <FilterField label="Max Age">
        <Input type="number" min={18} value={filters.maxAge} onChange={(e) => set("maxAge", e.target.value)} placeholder="60" />
      </FilterField>
    </div>
  );
}
