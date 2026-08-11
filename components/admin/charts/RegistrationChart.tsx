"use client";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

import { MONTHLY_REGISTRATIONS } from "@/lib/admin/dummy-data";
import { CHART_GRID, CHART_TEXT } from "@/components/admin/charts/chart-theme";

export function RegistrationChart() {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={MONTHLY_REGISTRATIONS} margin={{ left: -18, right: 8 }}>
        <defs>
          <linearGradient id="brideGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c2707a" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#c2707a" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="groomGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c9a15e" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#c9a15e" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={CHART_GRID} vertical={false} />
        <XAxis dataKey="month" tick={{ fontSize: 12, fill: CHART_TEXT }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 12, fill: CHART_TEXT }} axisLine={false} tickLine={false} />
        <Tooltip
          contentStyle={{ borderRadius: 12, border: "1px solid var(--admin-border)", background: "var(--admin-surface)", fontSize: 13 }}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Area type="monotone" dataKey="brides" name="Brides" stroke="#c2707a" fill="url(#brideGrad)" strokeWidth={2} />
        <Area type="monotone" dataKey="grooms" name="Grooms" stroke="#c9a15e" fill="url(#groomGrad)" strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
