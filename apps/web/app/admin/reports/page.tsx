"use client";

import * as React from "react";

import { getProfileStats, listProfiles } from "@/lib/api/profiles";
import { extractApiErrorMessage } from "@/lib/api/client";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { DistributionDonut } from "@/components/admin/charts/DistributionDonut";

function groupBy(items: { key: string | null }[]): { name: string; value: number }[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = item.key ?? "Unassigned";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
}

export default function ReportsPage() {
  const [stats, setStats] = React.useState<{ total: number; bride: number; groom: number } | null>(null);
  const [communityDist, setCommunityDist] = React.useState<{ name: string; value: number }[]>([]);
  const [districtDist, setDistrictDist] = React.useState<{ name: string; value: number }[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  React.useEffect(() => {
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const [statsResult, profiles] = await Promise.all([getProfileStats(), listProfiles()]);
        setStats(statsResult);
        setCommunityDist(groupBy(profiles.map((p) => ({ key: p.community }))));
        setDistrictDist(groupBy(profiles.map((p) => ({ key: p.district }))));
      } catch (error) {
        setLoadError(extractApiErrorMessage(error, "Could not load report data"));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Reports" }]} />
      <div>
        <h1 className="heading-section">Reports</h1>
        <p className="text-muted">Profile counts and distribution, computed from real submitted data.</p>
      </div>

      {loadError && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {loadError}
        </div>
      )}

      {/* Revenue, payments, and time-series registration trends aren't shown here:
          this backend has no Payment/Subscription domain and profiles don't carry
          a historical registration-event log, so there's no real data source for
          those charts yet - showing them would mean fabricating numbers. */}
      <Card>
        <CardHeader>
          <CardTitle>Revenue &amp; Payment Reports</CardTitle>
          <CardDescription>Not available - no Payment/Subscription backend exists yet.</CardDescription>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-5">
          <p className="text-xs uppercase tracking-wide text-zinc-400">Total Profiles</p>
          <p className="mt-1 text-2xl font-bold text-zinc-800 dark:text-zinc-100">{loading ? "…" : stats?.total ?? 0}</p>
        </CardContent></Card>
        <Card><CardContent className="p-5">
          <p className="text-xs uppercase tracking-wide text-zinc-400">Bride Profiles</p>
          <p className="mt-1 text-2xl font-bold text-zinc-800 dark:text-zinc-100">{loading ? "…" : stats?.bride ?? 0}</p>
        </CardContent></Card>
        <Card><CardContent className="p-5">
          <p className="text-xs uppercase tracking-wide text-zinc-400">Groom Profiles</p>
          <p className="mt-1 text-2xl font-bold text-zinc-800 dark:text-zinc-100">{loading ? "…" : stats?.groom ?? 0}</p>
        </CardContent></Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Community Distribution</CardTitle></CardHeader>
          <CardContent>
            {!loading && communityDist.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-400">No records found.</p>
            ) : (
              <DistributionDonut data={communityDist} />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>District Distribution</CardTitle></CardHeader>
          <CardContent>
            {!loading && districtDist.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-400">No records found.</p>
            ) : (
              <DistributionDonut data={districtDist} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
