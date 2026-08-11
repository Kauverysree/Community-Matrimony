"use client";

import * as React from "react";
import { Search } from "lucide-react";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Pagination } from "@/components/ui/pagination";

interface AuditEntry {
  id: string;
  actor: string;
  actorAvatar: string;
  action: string;
  target: string;
  ip: string;
  timestamp: string;
  severity: "info" | "warning" | "critical";
}

const ACTIONS = [
  "Approved bride profile", "Rejected groom profile", "Updated subscription plan", "Issued refund",
  "Suspended profile", "Updated master data", "Sent bulk notification", "Modified role permissions",
  "Deleted CMS page", "Verified Aadhaar document",
];
const ACTORS = ["Admin Rekha", "Admin Suresh", "Support Priya", "Verification Officer Kumar", "Super Admin"];

const LOGS: AuditEntry[] = Array.from({ length: 48 }, (_, i) => ({
  id: `LOG-${1000 + i}`,
  actor: ACTORS[i % ACTORS.length],
  actorAvatar: `https://i.pravatar.cc/100?img=${(i % 60) + 1}`,
  action: ACTIONS[i % ACTIONS.length],
  target: `CM${i % 2 === 0 ? "B" : "G"}${10000 + i}`,
  ip: `103.21.${i % 255}.${(i * 3) % 255}`,
  timestamp: new Date(Date.now() - i * 3 * 3600000).toISOString().replace("T", " ").slice(0, 19),
  severity: i % 9 === 0 ? "critical" : i % 4 === 0 ? "warning" : "info",
}));

const PAGE_SIZE = 12;

export default function AuditLogsPage() {
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);

  const filtered = LOGS.filter((l) => `${l.actor} ${l.action} ${l.target}`.toLowerCase().includes(search.toLowerCase()));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const items = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Audit Logs" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Audit Logs</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Every administrative action, tracked for accountability.</p>
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search logs…" className="pl-9" />
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-admin-border bg-admin-surface-2/60 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3">Actor</th>
                <th className="px-3 py-3">Action</th>
                <th className="px-3 py-3">Target</th>
                <th className="px-3 py-3">IP Address</th>
                <th className="px-3 py-3">Timestamp</th>
                <th className="px-3 py-3">Severity</th>
              </tr>
            </thead>
            <tbody>
              {items.map((log) => (
                <tr key={log.id} className="border-b border-admin-border last:border-0 hover:bg-admin-surface-2/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={log.actorAvatar} alt={log.actor} size={28} />
                      <span className="text-zinc-700 dark:text-zinc-200">{log.actor}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">{log.action}</td>
                  <td className="px-3 py-3 font-mono text-xs text-zinc-500">{log.target}</td>
                  <td className="px-3 py-3 font-mono text-xs text-zinc-500">{log.ip}</td>
                  <td className="px-3 py-3 text-xs text-zinc-500">{log.timestamp}</td>
                  <td className="px-3 py-3">
                    <Badge variant={log.severity === "critical" ? "danger" : log.severity === "warning" ? "warning" : "secondary"}>
                      {log.severity}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-admin-border p-4">
          <Pagination page={page} pageCount={pageCount} total={filtered.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
        </div>
      </Card>
    </div>
  );
}
