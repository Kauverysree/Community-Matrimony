"use client";

import * as React from "react";

import { listAllSubscriptions, type Subscription } from "@/lib/api/revenue";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";

const PAGE_SIZE = 12;

function formatDate(value: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function isExpired(sub: Subscription): boolean {
  if (!sub.end_date) return false;
  return new Date(sub.end_date).getTime() < Date.now();
}

export default function SubscriptionsPage() {
  const [subscriptions, setSubscriptions] = React.useState<Subscription[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    listAllSubscriptions()
      .then(setSubscriptions)
      .finally(() => setLoading(false));
  }, []);

  const filtered = subscriptions.filter((s) => s.user_id.toLowerCase().includes(search.toLowerCase()));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const items = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Subscriptions" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="heading-section">Subscriptions</h1>
          <p className="text-muted">{filtered.length} subscriptions across all plans.</p>
        </div>
        <Input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search by user ID…"
          className="max-w-xs"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          {loading ? (
            <p className="p-4 text-sm text-muted">Loading subscriptions…</p>
          ) : (
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="border-b border-admin-border bg-admin-surface-2/60 text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-4 py-3">User ID</th>
                  <th className="px-3 py-3">Plan</th>
                  <th className="px-3 py-3">Started</th>
                  <th className="px-3 py-3">Expires</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((s) => {
                  const expired = s.status === "active" && isExpired(s);
                  return (
                    <tr key={s.id} className="border-b border-admin-border last:border-0 hover:bg-admin-surface-2/40">
                      <td className="px-4 py-3 font-mono text-xs text-zinc-700 dark:text-zinc-200">{s.user_id}</td>
                      <td className="px-3 py-3">{s.plan_name ?? s.plan_id}</td>
                      <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">{formatDate(s.start_date)}</td>
                      <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">{formatDate(s.end_date)}</td>
                      <td className="px-3 py-3">
                        <Badge variant={expired ? "danger" : s.status === "active" ? "success" : "warning"}>
                          {expired ? "Expired" : s.status}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <CardContent className="border-t border-admin-border p-4">
          <Pagination page={page} pageCount={pageCount} total={filtered.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
        </CardContent>
      </Card>
    </div>
  );
}
