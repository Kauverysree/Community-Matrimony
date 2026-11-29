"use client";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { BarChart3 } from "lucide-react";

import type { MonthlyRegistration } from "@/lib/admin/dashboard-aggregate";
import { CHART_GRID, CHART_TEXT } from "@/components/admin/charts/chart-theme";
import { ChartEmptyState } from "@/components/admin/ChartCard";

export const BRIDE_COLOR = "#c92f73";
export const GROOM_COLOR = "#e7a9b2";

export function RegistrationChart({ data }: { data: MonthlyRegistration[] }) {
  const isEmpty = data.every((d) => d.brides === 0 && d.grooms === 0);

  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={260}>
        <AreaChart data={data} margin={{ left: -18, right: 8, top: 8 }}>
          <defs>
            <linearGradient id="brideGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={BRIDE_COLOR} stopOpacity={0.35} />
              <stop offset="100%" stopColor={BRIDE_COLOR} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="groomGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={GROOM_COLOR} stopOpacity={0.45} />
              <stop offset="100%" stopColor={GROOM_COLOR} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={CHART_GRID} vertical={false} strokeDasharray="3 6" />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: CHART_TEXT }} axisLine={false} tickLine={false} />
          {/* Fixed 0–12 scale while empty so the axes still draw, as in the design */}
          <YAxis
            tick={{ fontSize: 11, fill: CHART_TEXT }}
            axisLine={false}
            tickLine={false}
            domain={isEmpty ? [0, 12] : [0, "auto"]}
            ticks={isEmpty ? [0, 3, 6, 9, 12] : undefined}
          />
          <Tooltip
            contentStyle={{ borderRadius: 12, border: "1px solid var(--admin-border)", background: "var(--admin-surface)", fontSize: 13 }}
          />
          <Area type="monotone" dataKey="brides" name="Brides" stroke={BRIDE_COLOR} fill="url(#brideGrad)" strokeWidth={2} />
          <Area type="monotone" dataKey="grooms" name="Grooms" stroke={GROOM_COLOR} fill="url(#groomGrad)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
      {isEmpty && (
        <ChartEmptyState
          icon={BarChart3}
          title="No registration data yet"
          description="Data will appear here once members start registering."
        />
      )}
    </div>
  );
}
