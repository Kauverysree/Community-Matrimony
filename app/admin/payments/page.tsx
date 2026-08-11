"use client";

import * as React from "react";
import { toast } from "sonner";
import { IndianRupee, CheckCircle2, Clock3, XCircle, Download, RotateCcw } from "lucide-react";

import { TRANSACTIONS, PAYMENT_METHOD_BREAKDOWN } from "@/lib/admin/payments-data";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/admin/StatCard";
import { DistributionDonut } from "@/components/admin/charts/DistributionDonut";
import { RevenueChart } from "@/components/admin/charts/RevenueChart";

export default function PaymentsPage() {
  const [statusFilter, setStatusFilter] = React.useState("");

  const totals = React.useMemo(() => {
    const successful = TRANSACTIONS.filter((t) => t.status === "successful");
    const revenue = successful.reduce((sum, t) => sum + t.amount, 0);
    return {
      revenue,
      successful: successful.length,
      pending: TRANSACTIONS.filter((t) => t.status === "pending").length,
      failed: TRANSACTIONS.filter((t) => t.status === "failed").length,
    };
  }, []);

  const filtered = statusFilter ? TRANSACTIONS.filter((t) => t.status === statusFilter) : TRANSACTIONS;

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Payments" }]} />
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Payment Management</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Track revenue, transactions, and refunds across the platform.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Total Revenue" value={`₹${(totals.revenue / 100000).toFixed(1)}L`} icon={IndianRupee} tone="emerald" trend={9.4} index={0} />
        <StatCard label="Successful" value={totals.successful.toString()} icon={CheckCircle2} tone="primary" trend={5.2} index={1} />
        <StatCard label="Pending" value={totals.pending.toString()} icon={Clock3} tone="amber" trend={-1.8} index={2} />
        <StatCard label="Failed" value={totals.failed.toString()} icon={XCircle} tone="rose" trend={-3.1} index={3} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Revenue Trend</CardTitle>
            <CardDescription>Monthly gross revenue (₹)</CardDescription>
          </CardHeader>
          <CardContent><RevenueChart /></CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Payment Methods</CardTitle>
            <CardDescription>UPI, Card, Net Banking, Wallet</CardDescription>
          </CardHeader>
          <CardContent><DistributionDonut data={PAYMENT_METHOD_BREAKDOWN} /></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Transactions</CardTitle>
            <CardDescription>{filtered.length} records</CardDescription>
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
            <option value="">All Statuses</option>
            <option value="successful">Successful</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </Select>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-y border-admin-border bg-admin-surface-2/60 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3">Txn ID</th>
                <th className="px-3 py-3">Profile</th>
                <th className="px-3 py-3">Plan</th>
                <th className="px-3 py-3">Amount</th>
                <th className="px-3 py-3">Method</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 25).map((t) => (
                <tr key={t.id} className="border-b border-admin-border last:border-0 hover:bg-admin-surface-2/40">
                  <td className="px-4 py-3 font-medium text-zinc-700 dark:text-zinc-200">{t.id}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={t.profilePhoto} alt={t.profileName} size={28} />
                      <span className="text-zinc-700 dark:text-zinc-200">{t.profileName}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3">{t.plan}</td>
                  <td className="px-3 py-3">₹{t.amount.toLocaleString("en-IN")}</td>
                  <td className="px-3 py-3">{t.method}</td>
                  <td className="px-3 py-3">{t.date}</td>
                  <td className="px-3 py-3">
                    <Badge variant={t.status === "successful" ? "success" : t.status === "failed" ? "danger" : "warning"}>{t.status}</Badge>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button onClick={() => toast.success(`Receipt downloaded for ${t.id}`)} className="rounded-md p-1.5 text-zinc-400 hover:bg-admin-surface-2 hover:text-admin-primary" title="Download Receipt">
                        <Download className="h-4 w-4" />
                      </button>
                      {t.status === "successful" && (
                        <button onClick={() => toast.success(`Refund initiated for ${t.id}`)} className="rounded-md p-1.5 text-zinc-400 hover:bg-admin-surface-2 hover:text-admin-primary" title="Refund">
                          <RotateCcw className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
