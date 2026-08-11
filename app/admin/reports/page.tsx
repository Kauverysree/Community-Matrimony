"use client";

import { toast } from "sonner";
import { FileText, FileSpreadsheet, Download } from "lucide-react";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RegistrationChart } from "@/components/admin/charts/RegistrationChart";
import { RevenueChart } from "@/components/admin/charts/RevenueChart";
import { DistributionDonut } from "@/components/admin/charts/DistributionDonut";
import { COMMUNITY_DISTRIBUTION, STATE_DISTRIBUTION, DASHBOARD_STATS } from "@/lib/admin/dummy-data";

const REPORT_ROWS = [
  { metric: "New Registrations", value: DASHBOARD_STATS.newRegistrations },
  { metric: "Verified Profiles", value: DASHBOARD_STATS.verifiedUsers },
  { metric: "Premium Upgrades", value: DASHBOARD_STATS.premiumMembers },
  { metric: "Payments Processed", value: DASHBOARD_STATS.totalPayments },
  { metric: "Support Tickets Closed", value: 214 },
];

export default function ReportsPage() {
  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Reports" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Reports</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Registrations, revenue, communities, states, and payments.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => toast.success("Report downloaded as PDF")}>
            <FileText className="h-4 w-4" /> PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => toast.success("Report downloaded as Excel")}>
            <FileSpreadsheet className="h-4 w-4" /> Excel
          </Button>
          <Button variant="outline" size="sm" onClick={() => toast.success("Report downloaded as CSV")}>
            <Download className="h-4 w-4" /> CSV
          </Button>
        </div>
      </div>

      <Tabs defaultValue="monthly">
        <TabsList>
          <TabsTrigger value="daily">Daily</TabsTrigger>
          <TabsTrigger value="weekly">Weekly</TabsTrigger>
          <TabsTrigger value="monthly">Monthly</TabsTrigger>
          <TabsTrigger value="yearly">Yearly</TabsTrigger>
        </TabsList>

        {["daily", "weekly", "monthly", "yearly"].map((period) => (
          <TabsContent key={period} value={period}>
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <Card>
                  <CardHeader><CardTitle>Registrations</CardTitle><CardDescription>Brides vs grooms</CardDescription></CardHeader>
                  <CardContent><RegistrationChart /></CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle>Revenue</CardTitle><CardDescription>Gross revenue trend</CardDescription></CardHeader>
                  <CardContent><RevenueChart /></CardContent>
                </Card>
              </div>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader><CardTitle>Community Distribution</CardTitle></CardHeader>
                  <CardContent><DistributionDonut data={COMMUNITY_DISTRIBUTION} /></CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle>State Distribution</CardTitle></CardHeader>
                  <CardContent><DistributionDonut data={STATE_DISTRIBUTION} /></CardContent>
                </Card>
              </div>
              <Card>
                <CardHeader><CardTitle>Summary</CardTitle></CardHeader>
                <CardContent className="overflow-x-auto p-0">
                  <table className="w-full text-left text-sm">
                    <thead className="border-y border-admin-border bg-admin-surface-2/60 text-xs uppercase text-zinc-500">
                      <tr><th className="px-4 py-2.5">Metric</th><th className="px-4 py-2.5">Value</th></tr>
                    </thead>
                    <tbody>
                      {REPORT_ROWS.map((r) => (
                        <tr key={r.metric} className="border-b border-admin-border last:border-0">
                          <td className="px-4 py-2.5 text-zinc-600 dark:text-zinc-300">{r.metric}</td>
                          <td className="px-4 py-2.5 font-semibold text-zinc-800 dark:text-zinc-100">{r.value.toLocaleString("en-IN")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
