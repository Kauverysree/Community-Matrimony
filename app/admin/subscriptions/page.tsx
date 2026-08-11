"use client";

import * as React from "react";
import { toast } from "sonner";
import { RefreshCcw, Ban } from "lucide-react";

import { ALL_PROFILES } from "@/lib/admin/dummy-data";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { SubscriptionBadge } from "@/components/admin/profiles/ProfileBadges";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";

const SUBSCRIBERS = ALL_PROFILES.filter((p) => p.subscription !== "Free");
const PAGE_SIZE = 12;

export default function SubscriptionsPage() {
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);

  const filtered = SUBSCRIBERS.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const items = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Subscriptions" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Active Subscriptions</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{filtered.length} paying members across all plans.</p>
        </div>
        <Input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search subscriber…"
          className="max-w-xs"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="border-b border-admin-border bg-admin-surface-2/60 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3">Subscriber</th>
                <th className="px-3 py-3">Plan</th>
                <th className="px-3 py-3">Started</th>
                <th className="px-3 py-3">Expires</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p, i) => {
                const expired = i % 7 === 0;
                return (
                  <tr key={p.id} className="border-b border-admin-border last:border-0 hover:bg-admin-surface-2/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar src={p.photo} alt={p.name} size={32} />
                        <span>
                          <span className="block font-medium text-zinc-800 dark:text-zinc-100">{p.name}</span>
                          <span className="block text-xs text-zinc-400">{p.profileId}</span>
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3"><SubscriptionBadge tier={p.subscription} /></td>
                    <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">2026-0{(i % 6) + 1}-12</td>
                    <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">2026-1{(i % 2) + 1}-12</td>
                    <td className="px-3 py-3">
                      <Badge variant={expired ? "danger" : "success"}>{expired ? "Expired" : "Active"}</Badge>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button onClick={() => toast.success(`Renewed subscription for ${p.name}`)} className="rounded-md p-1.5 text-zinc-400 hover:bg-admin-surface-2 hover:text-admin-primary" title="Renew">
                          <RefreshCcw className="h-4 w-4" />
                        </button>
                        <button onClick={() => toast.success(`Cancelled subscription for ${p.name}`)} className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-500" title="Cancel">
                          <Ban className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <CardContent className="border-t border-admin-border p-4">
          <Pagination page={page} pageCount={pageCount} total={filtered.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
        </CardContent>
      </Card>
    </div>
  );
}
