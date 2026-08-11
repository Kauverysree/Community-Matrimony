"use client";

import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { WelcomeHero } from "@/components/admin/WelcomeHero";
import { ActivityFeed } from "@/components/admin/ActivityFeed";
import { RegistrationChart } from "@/components/admin/charts/RegistrationChart";
import { RevenueChart } from "@/components/admin/charts/RevenueChart";
import { GenderRatioChart } from "@/components/admin/charts/GenderRatioChart";
import { SubscriptionSalesChart } from "@/components/admin/charts/SubscriptionSalesChart";
import { AgeDistributionChart } from "@/components/admin/charts/AgeDistributionChart";
import { DistributionDonut } from "@/components/admin/charts/DistributionDonut";
import { COMMUNITY_DISTRIBUTION, STATE_DISTRIBUTION } from "@/lib/admin/dummy-data";

export default function AdminDashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb items={[{ label: "Dashboard" }]} />

      <WelcomeHero />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Monthly Registrations</CardTitle>
            <CardDescription>Bride vs. groom sign-ups over the last 12 months</CardDescription>
          </CardHeader>
          <CardContent>
            <RegistrationChart />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Gender Ratio</CardTitle>
            <CardDescription>Overall platform composition</CardDescription>
          </CardHeader>
          <CardContent>
            <GenderRatioChart />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Revenue Trend</CardTitle>
            <CardDescription>Monthly gross revenue (₹)</CardDescription>
          </CardHeader>
          <CardContent>
            <RevenueChart />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Subscription Sales</CardTitle>
            <CardDescription>Plans sold this quarter</CardDescription>
          </CardHeader>
          <CardContent>
            <SubscriptionSalesChart />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Age Distribution</CardTitle>
            <CardDescription>Across all active profiles</CardDescription>
          </CardHeader>
          <CardContent>
            <AgeDistributionChart />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Community Distribution</CardTitle>
            <CardDescription>Top communities by membership</CardDescription>
          </CardHeader>
          <CardContent>
            <DistributionDonut data={COMMUNITY_DISTRIBUTION} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>State Distribution</CardTitle>
            <CardDescription>Members by state</CardDescription>
          </CardHeader>
          <CardContent>
            <DistributionDonut data={STATE_DISTRIBUTION} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
          <CardDescription>Latest events across the platform</CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <ActivityFeed />
        </CardContent>
      </Card>
    </div>
  );
}
