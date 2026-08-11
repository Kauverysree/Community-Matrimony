"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ResponsiveContainer } from "recharts";

import { SUBSCRIPTION_SALES } from "@/lib/admin/dummy-data";
import { CHART_COLORS, CHART_GRID, CHART_TEXT } from "@/components/admin/charts/chart-theme";

export function SubscriptionSalesChart() {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={SUBSCRIPTION_SALES} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid stroke={CHART_GRID} horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 12, fill: CHART_TEXT }} axisLine={false} tickLine={false} />
        <YAxis dataKey="name" type="category" tick={{ fontSize: 12, fill: CHART_TEXT }} axisLine={false} tickLine={false} width={56} />
        <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--admin-border)", background: "var(--admin-surface)", fontSize: 13 }} />
        <Bar dataKey="value" radius={[0, 8, 8, 0]} maxBarSize={22}>
          {SUBSCRIPTION_SALES.map((entry, i) => (
            <Cell key={entry.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
