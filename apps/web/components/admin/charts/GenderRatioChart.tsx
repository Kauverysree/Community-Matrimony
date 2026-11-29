"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

import type { DistributionEntry } from "@/lib/admin/dashboard-aggregate";
import { LegendDot } from "@/components/admin/ChartCard";

const COLORS = ["#c92f73", "#e7a9b2"];
const EMPTY_RING = "#f6d9d8";

export function GenderRatioChart({ data }: { data: DistributionEntry[] }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const isEmpty = total === 0;
  // A single pale ring keeps the donut visible while there's nothing to show.
  const slices = isEmpty ? [{ name: "empty", value: 1 }] : data;

  return (
    <div className="flex items-center gap-6">
      <div className="relative h-[200px] w-[200px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={slices} dataKey="value" nameKey="name" innerRadius={62} outerRadius={88} paddingAngle={isEmpty ? 0 : 3} isAnimationActive={!isEmpty}>
              {slices.map((entry, i) => (
                <Cell key={entry.name} fill={isEmpty ? EMPTY_RING : COLORS[i % COLORS.length]} stroke="none" />
              ))}
            </Pie>
            {!isEmpty && (
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--admin-border)", background: "var(--admin-surface)", fontSize: 13 }} />
            )}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className="font-heading text-[26px] leading-none text-wed-mulberry dark:text-wed-rose">{total}</p>
          <p className="mt-1 text-[11px] text-zinc-400">Total Members</p>
        </div>
      </div>

      <ul className="flex flex-1 flex-col gap-3">
        {data.map((entry, i) => {
          const pct = total === 0 ? 0 : Math.round((entry.value / total) * 100);
          return (
            <li key={entry.name} className="flex items-center justify-between text-[13px]">
              <LegendDot color={COLORS[i % COLORS.length]} label={entry.name} />
              <span className="font-semibold text-zinc-700 dark:text-zinc-200">{pct}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
