"use client";

import * as React from "react";
import {
  BarChart3,
  ClipboardCheck,
  CreditCard,
  History,
  Layers,
  MapPin,
  PieChart,
  TrendingUp,
  UserPlus,
  Users,
  Users2,
} from "lucide-react";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { WelcomeHero } from "@/components/admin/WelcomeHero";
import { StatCard } from "@/components/admin/StatCard";
import { ChartCard, LegendDot } from "@/components/admin/ChartCard";
import { ActivityFeed } from "@/components/admin/ActivityFeed";
import { RegistrationChart, BRIDE_COLOR, GROOM_COLOR } from "@/components/admin/charts/RegistrationChart";
import { RevenueChart } from "@/components/admin/charts/RevenueChart";
import { GenderRatioChart } from "@/components/admin/charts/GenderRatioChart";
import { SubscriptionSalesChart } from "@/components/admin/charts/SubscriptionSalesChart";
import { AgeDistributionChart } from "@/components/admin/charts/AgeDistributionChart";
import { DistributionDonut } from "@/components/admin/charts/DistributionDonut";
import { useAuthStore } from "@/lib/stores/auth-store";
import { getAdminRoleLabel } from "@/lib/admin/role-labels";
import { listProfiles, getProfileStats, type ApiProfileListItem } from "@/lib/api/profiles";
import { listAllSubscriptions, listAllPayments, type Subscription, type Payment } from "@/lib/api/revenue";
import { listAuditLogs, type AuditLogEntry } from "@/lib/api/audit-logs";
import {
  aggregateMonthlyRegistrations,
  aggregateGenderRatio,
  aggregateAgeDistribution,
  aggregateCommunityDistribution,
  aggregateStateDistribution,
  aggregateRevenueTrend,
  aggregateSubscriptionSales,
} from "@/lib/admin/dashboard-aggregate";

interface DashboardData {
  profiles: ApiProfileListItem[];
  stats: { total: number; bride: number; groom: number };
  subscriptions: Subscription[];
  payments: Payment[];
  activity: AuditLogEntry[];
}

function isThisMonth(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export default function AdminDashboardPage() {
  const [data, setData] = React.useState<DashboardData | null>(null);
  const user = useAuthStore((state) => state.user);

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([
      listProfiles(),
      getProfileStats(),
      listAllSubscriptions(),
      listAllPayments(),
      listAuditLogs(),
    ]).then(([profiles, stats, subscriptions, payments, activity]) => {
      if (!cancelled) setData({ profiles, stats, subscriptions, payments, activity });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const profiles = data?.profiles ?? [];
  const subscriptions = data?.subscriptions ?? [];
  const payments = data?.payments ?? [];
  const activity = data?.activity ?? [];
  const stats = data?.stats ?? { total: 0, bride: 0, groom: 0 };

  const newThisMonth = profiles.filter((p) => isThisMonth(p.created_at)).length;
  const pendingApprovals = profiles.filter((p) => p.status === "pending_approval").length;
  const paymentsThisMonth = payments
    .filter((p) => p.status === "success" && isThisMonth(p.payment_date ?? p.created_at))
    .reduce((sum, p) => sum + p.amount, 0);

  const greetingName = getAdminRoleLabel(user?.roles ?? []) || "Admin";

  return (
    <div className="flex flex-col gap-5">
      <Breadcrumb items={[{ label: "Dashboard" }]} />

      <WelcomeHero name={greetingName} hasActivity={stats.total > 0} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} value={String(stats.total)} label="Total Members" hint="All registered profiles" index={0} />
        <StatCard icon={UserPlus} value={String(newThisMonth)} label="New Registrations" hint="This month" index={1} />
        <StatCard icon={ClipboardCheck} value={String(pendingApprovals)} label="Pending Approvals" hint="Awaiting review" index={2} />
        <StatCard
          icon={CreditCard}
          value={paymentsThisMonth === 0 ? "0" : inr.format(paymentsThisMonth)}
          label="Total Payments"
          hint="This month"
          index={3}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          icon={BarChart3}
          title="Monthly Registrations"
          subtitle="Bride vs. groom sign-ups over the last 12 months"
          legend={
            <>
              <LegendDot color={BRIDE_COLOR} label="Brides" />
              <LegendDot color={GROOM_COLOR} label="Grooms" />
            </>
          }
        >
          <RegistrationChart data={aggregateMonthlyRegistrations(profiles)} />
        </ChartCard>
        <ChartCard icon={PieChart} title="Gender Ratio" subtitle="Overall platform composition">
          <GenderRatioChart data={aggregateGenderRatio(stats.bride, stats.groom)} />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard className="xl:col-span-2" icon={TrendingUp} title="Revenue Trend" subtitle="Monthly gross revenue (₹)">
          <RevenueChart data={aggregateRevenueTrend(payments)} />
        </ChartCard>
        <ChartCard icon={Layers} title="Subscription Sales" subtitle="Plans sold, all time">
          <SubscriptionSalesChart data={aggregateSubscriptionSales(subscriptions)} />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard icon={Users} title="Age Distribution" subtitle="Across all active profiles">
          <AgeDistributionChart data={aggregateAgeDistribution(profiles)} />
        </ChartCard>
        <ChartCard icon={Users2} title="Community Distribution" subtitle="Top communities by membership">
          <DistributionDonut data={aggregateCommunityDistribution(profiles)} />
        </ChartCard>
        <ChartCard icon={MapPin} title="State Distribution" subtitle="Members by state">
          <DistributionDonut data={aggregateStateDistribution(profiles)} />
        </ChartCard>
      </div>

      <ChartCard icon={History} title="Recent Activity" subtitle="Latest admin actions across the platform">
        <ActivityFeed items={activity} />
      </ChartCard>
    </div>
  );
}
