"use client";

import * as React from "react";
import { Search } from "lucide-react";

import { listAuditLogs, type AuditLogEntry } from "@/lib/api/audit-logs";
import { extractApiErrorMessage } from "@/lib/api/client";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";

const PAGE_SIZE = 12;

export default function AuditLogsPage() {
  const [logs, setLogs] = React.useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);

  const load = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setLogs(await listAuditLogs());
    } catch (error) {
      setLoadError(extractApiErrorMessage(error, "Could not load audit logs"));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const filtered = logs.filter((l) =>
    `${l.action} ${l.target_table} ${l.target_id}`.toLowerCase().includes(search.toLowerCase()),
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const items = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Audit Logs" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="heading-section">Audit Logs</h1>
          <p className="text-muted">
            Every create/edit/delete made through the /admin database console, tracked for accountability.
          </p>
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search logs…" className="pl-9" />
        </div>
      </div>

      {loadError && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {loadError} <button className="underline" onClick={() => load()}>Retry</button>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-admin-border bg-admin-surface-2/60 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3">Actor (user id)</th>
                <th className="px-3 py-3">Action</th>
                <th className="px-3 py-3">Table</th>
                <th className="px-3 py-3">Target</th>
                <th className="px-3 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-zinc-400">Loading…</td></tr>
              )}
              {!loading && !loadError && items.map((log) => (
                <tr key={log.id} className="border-b border-admin-border last:border-0 hover:bg-admin-surface-2/40">
                  <td className="px-4 py-3 font-mono text-xs text-zinc-500">{log.actor_user_id ?? "system"}</td>
                  <td className="px-3 py-3">
                    <Badge variant={log.action === "delete" ? "danger" : log.action === "create" ? "success" : "secondary"}>
                      {log.action}
                    </Badge>
                  </td>
                  <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">{log.target_table}</td>
                  <td className="px-3 py-3 font-mono text-xs text-zinc-500">{log.target_id}</td>
                  <td className="px-3 py-3 text-xs text-zinc-500">{new Date(log.created_at).toLocaleString()}</td>
                </tr>
              ))}
              {!loading && !loadError && filtered.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-zinc-400">No records found.</td></tr>
              )}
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
