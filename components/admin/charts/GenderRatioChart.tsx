"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";

import { GENDER_RATIO } from "@/lib/admin/dummy-data";

const COLORS = ["#c2707a", "#c9a15e"];

export function GenderRatioChart() {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie data={GENDER_RATIO} dataKey="value" nameKey="name" innerRadius={60} outerRadius={90} paddingAngle={3}>
          {GENDER_RATIO.map((entry, i) => (
            <Cell key={entry.name} fill={COLORS[i % COLORS.length]} stroke="none" />
          ))}
        </Pie>
        <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--admin-border)", background: "var(--admin-surface)", fontSize: 13 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
