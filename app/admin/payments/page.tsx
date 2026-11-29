"use client";

import * as React from "react";
import { IndianRupee, CheckCircle2, Clock3, XCircle } from "lucide-react";

import { getAdminDashboardStats, listAllPayments, type AdminDashboardStats, type Payment } from "@/lib/api/revenue";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/admin/StatCard";

function formatCurrency(amount: number, currency = "INR") {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

function formatDate(value: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function PaymentsPage() {
  const [statusFilter, setStatusFilter] = React.useState("");
  const [payments, setPayments] = React.useState<Payment[]>([]);
  const [stats, setStats] = React.useState<AdminDashboardStats | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    Promise.all([listAllPayments(), getAdminDashboardStats()])
      .then(([paymentsData, statsData]) => {
        setPayments(paymentsData);
        setStats(statsData);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = statusFilter ? payments.filter((p) => p.status === statusFilter) : payments;

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Payments" }]} />
      <div>
        <h1 className="heading-section">Payment Management</h1>
        <p className="text-muted">Track revenue, transactions, and refunds across the platform.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Total Revenue" value={stats ? formatCurrency(stats.total_revenue) : "-"} icon={IndianRupee} tone="emerald" index={0} />
        <StatCard label="Successful" value={stats ? String(stats.successful_payments) : "-"} icon={CheckCircle2} tone="primary" index={1} />
        <StatCard label="Active Subscribers" value={stats ? String(stats.active_subscribers) : "-"} icon={Clock3} tone="amber" index={2} />
        <StatCard label="Failed" value={stats ? String(stats.failed_payments) : "-"} icon={XCircle} tone="rose" index={3} />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Transactions</CardTitle>
            <CardDescription>{filtered.length} records</CardDescription>
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
            <option value="">All Statuses</option>
            <option value="success">Successful</option>
            <option value="created">Pending</option>
            <option value="failed">Failed</option>
          </Select>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {loading ? (
            <p className="p-4 text-sm text-muted">Loading payments…</p>
          ) : filtered.length === 0 ? (
            <p className="p-4 text-sm text-muted">No payments recorded yet.</p>
          ) : (
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-y border-admin-border bg-admin-surface-2/60 text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Payment ID</th>
                  <th className="px-3 py-3">User</th>
                  <th className="px-3 py-3">Amount</th>
                  <th className="px-3 py-3">Method</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 100).map((p) => (
                  <tr key={p.id} className="border-b border-admin-border last:border-0 hover:bg-admin-surface-2/40">
                    <td className="px-4 py-3 font-medium text-zinc-700 dark:text-zinc-200">{p.razorpay_payment_id ?? p.id}</td>
                    <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">{p.user_id}</td>
                    <td className="px-3 py-3">{formatCurrency(p.amount, p.currency)}</td>
                    <td className="px-3 py-3">{p.payment_method ?? "-"}</td>
                    <td className="px-3 py-3">{formatDate(p.payment_date ?? p.created_at)}</td>
                    <td className="px-3 py-3">
                      <Badge variant={p.status === "success" ? "success" : p.status === "failed" ? "danger" : "warning"}>{p.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
