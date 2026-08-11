"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

import { REVENUE_TREND } from "@/lib/admin/dummy-data";
import { CHART_GRID, CHART_TEXT } from "@/components/admin/charts/chart-theme";

export function RevenueChart() {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={REVENUE_TREND} margin={{ left: -12, right: 8 }}>
        <CartesianGrid stroke={CHART_GRID} vertical={false} />
        <XAxis dataKey="month" tick={{ fontSize: 12, fill: CHART_TEXT }} axisLine={false} tickLine={false} />
        <YAxis
          tick={{ fontSize: 12, fill: CHART_TEXT }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `₹${(v / 100000).toFixed(1)}L`}
        />
        <Tooltip
          formatter={(value) => [`₹${Number(value).toLocaleString("en-IN")}`, "Revenue"]}
          contentStyle={{ borderRadius: 12, border: "1px solid var(--admin-border)", background: "var(--admin-surface)", fontSize: 13 }}
        />
        <Bar dataKey="revenue" fill="#c2707a" radius={[8, 8, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}
