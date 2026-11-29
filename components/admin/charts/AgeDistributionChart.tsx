"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

import type { AgeBucket } from "@/lib/admin/dashboard-aggregate";
import { CHART_GRID, CHART_TEXT } from "@/components/admin/charts/chart-theme";

export function AgeDistributionChart({ data }: { data: AgeBucket[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ left: -18, right: 8 }}>
        <CartesianGrid stroke={CHART_GRID} vertical={false} />
        <XAxis dataKey="range" tick={{ fontSize: 12, fill: CHART_TEXT }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 12, fill: CHART_TEXT }} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--admin-border)", background: "var(--admin-surface)", fontSize: 13 }} />
        <Bar dataKey="count" fill="#a85862" radius={[8, 8, 0, 0]} maxBarSize={40} />
      </BarChart>
    </ResponsiveContainer>
  );
}
