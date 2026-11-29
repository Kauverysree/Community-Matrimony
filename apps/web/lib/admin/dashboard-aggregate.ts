import type { ApiProfileListItem } from "@/lib/api/profiles";
import type { Payment, Subscription } from "@/lib/api/revenue";

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Rolling last-12-months window ending at the current month, rather than a
// fixed Jan-Dec - a fresh dashboard viewed in any month should still show a
// meaningful trailing year.
function last12Months(): { key: string; label: string }[] {
  const now = new Date();
  const months: { key: string; label: string }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: MONTH_LABELS[d.getMonth()] });
  }
  return months;
}

export interface MonthlyRegistration {
  month: string;
  brides: number;
  grooms: number;
}

export function aggregateMonthlyRegistrations(profiles: ApiProfileListItem[]): MonthlyRegistration[] {
  const months = last12Months();
  const buckets = new Map(months.map((m) => [m.key, { brides: 0, grooms: 0 }]));

  for (const p of profiles) {
    const created = new Date(p.created_at);
    const key = `${created.getFullYear()}-${created.getMonth()}`;
    const bucket = buckets.get(key);
    if (!bucket) continue;
    if (p.profile_type === "bride") bucket.brides++;
    else if (p.profile_type === "groom") bucket.grooms++;
  }

  return months.map((m) => ({ month: m.label, ...buckets.get(m.key)! }));
}

export interface DistributionEntry {
  name: string;
  value: number;
}

export function aggregateGenderRatio(brideCount: number, groomCount: number): DistributionEntry[] {
  return [
    { name: "Brides", value: brideCount },
    { name: "Grooms", value: groomCount },
  ];
}

export interface AgeBucket {
  range: string;
  count: number;
}

const AGE_RANGES: [string, number, number][] = [
  ["18-24", 18, 24],
  ["25-29", 25, 29],
  ["30-34", 30, 34],
  ["35-39", 35, 39],
  ["40-45", 40, 45],
  ["45+", 46, Infinity],
];

function computeAge(dob: string): number | null {
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age--;
  return age;
}

export function aggregateAgeDistribution(profiles: ApiProfileListItem[]): AgeBucket[] {
  const counts = AGE_RANGES.map(() => 0);
  for (const p of profiles) {
    if (!p.date_of_birth) continue;
    const age = computeAge(p.date_of_birth);
    if (age === null) continue;
    const idx = AGE_RANGES.findIndex(([, min, max]) => age >= min && age <= max);
    if (idx >= 0) counts[idx]++;
  }
  return AGE_RANGES.map(([range], i) => ({ range, count: counts[i] }));
}

function topByField(
  profiles: ApiProfileListItem[],
  field: "community" | "state",
  limit: number,
): DistributionEntry[] {
  const counts = new Map<string, number>();
  for (const p of profiles) {
    const value = p[field];
    if (!value) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, value]) => ({ name, value }));
}

export function aggregateCommunityDistribution(profiles: ApiProfileListItem[]): DistributionEntry[] {
  return topByField(profiles, "community", 7);
}

export function aggregateStateDistribution(profiles: ApiProfileListItem[]): DistributionEntry[] {
  return topByField(profiles, "state", 8);
}

export interface RevenuePoint {
  month: string;
  revenue: number;
}

export function aggregateRevenueTrend(payments: Payment[]): RevenuePoint[] {
  const months = last12Months();
  const buckets = new Map(months.map((m) => [m.key, 0]));

  for (const p of payments) {
    if (p.status !== "success") continue;
    const created = new Date(p.created_at);
    const key = `${created.getFullYear()}-${created.getMonth()}`;
    if (buckets.has(key)) buckets.set(key, buckets.get(key)! + p.amount);
  }

  return months.map((m) => ({ month: m.label, revenue: buckets.get(m.key)! }));
}

export function aggregateSubscriptionSales(subscriptions: Subscription[]): DistributionEntry[] {
  const counts = new Map<string, number>();
  for (const s of subscriptions) {
    const label = s.plan_name ?? s.plan_id;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()].map(([name, value]) => ({ name, value }));
}
