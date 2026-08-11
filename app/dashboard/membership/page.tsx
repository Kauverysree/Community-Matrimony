"use client";

import { Check, Crown, IndianRupee, RefreshCw, Shield } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ComingSoon } from "@/components/dashboard/ComingSoon";
import { MEMBERSHIP_PLANS, MEMBERSHIP_BENEFITS, PAYMENT_HISTORY } from "@/lib/demo/matrimony-mock";

const CURRENT_PLAN = "Gold";

export default function MembershipPage() {
  return (
    <>
      <ModuleHeader icon={Shield} title="Membership" description="Manage your plan, unlock benefits and review your billing history.">
        <ComingSoon triggerClassName="inline-flex h-10 items-center justify-center rounded-full bg-wed-gold px-5 text-sm font-semibold text-wed-brown hover:bg-wed-gold/90">
          Renew Membership
        </ComingSoon>
      </ModuleHeader>

      <StatTileRow>
        <StatTile icon={Crown} label="Current Plan" value={CURRENT_PLAN} />
        <StatTile icon={RefreshCw} label="Renews In" value="12 days" />
        <StatTile icon={IndianRupee} label="Contacts Left" value="48 / 75" />
        <StatTile icon={Check} label="Status" value="Active" />
      </StatTileRow>

      <Tabs defaultValue="status">
        <TabsList>
          <TabsTrigger value="status">Membership Status</TabsTrigger>
          <TabsTrigger value="plans">Membership Plan</TabsTrigger>
          <TabsTrigger value="upgrade">Upgrade</TabsTrigger>
          <TabsTrigger value="benefits">Benefits</TabsTrigger>
          <TabsTrigger value="payments">Payment History</TabsTrigger>
        </TabsList>

        <TabsContent value="status">
          <Card>
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-zinc-400">Active Plan</p>
                <h3 className="flex items-center gap-2 text-2xl font-semibold text-wed-mulberry">
                  <Crown className="h-5 w-5 text-wed-gold" /> {CURRENT_PLAN} Membership
                </h3>
                <p className="mt-1 text-sm text-zinc-500">Valid until 18 Jan 2027 • Auto-renewal is on</p>
              </div>
              <ComingSoon triggerClassName="inline-flex h-10 items-center justify-center rounded-full border border-wed-rose/40 px-5 text-sm font-semibold text-wed-mulberry hover:bg-wed-blush">
                Manage Auto-renewal
              </ComingSoon>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="plans">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MEMBERSHIP_PLANS.map((plan) => (
              <Card
                key={plan.id}
                className={plan.highlight ? "border-wed-gold ring-2 ring-wed-gold/40" : "border-wed-rose/30"}
              >
                <CardContent className="flex flex-col gap-3 p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold text-wed-mulberry">{plan.name}</h3>
                    {plan.name === CURRENT_PLAN && <Badge variant="success">Current</Badge>}
                    {plan.highlight && plan.name !== CURRENT_PLAN && <Badge>Popular</Badge>}
                  </div>
                  <p className="text-2xl font-semibold text-wed-mulberry">{plan.price}</p>
                  <p className="text-xs text-zinc-500">{plan.duration} • {plan.contacts}</p>
                  <ul className="flex flex-col gap-1.5 text-xs text-zinc-600">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-wed-flamingo" /> {f}
                      </li>
                    ))}
                  </ul>
                  <ComingSoon
                    className="mt-auto block w-full"
                    triggerClassName="inline-flex h-9 w-full items-center justify-center rounded-full bg-wed-flamingo text-sm font-semibold text-white hover:bg-wed-raspberry"
                  >
                    {plan.name === CURRENT_PLAN ? "Current Plan" : "Choose Plan"}
                  </ComingSoon>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="upgrade">
          <Card className="border-wed-rose/30">
            <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
              <Crown className="h-10 w-10 text-wed-gold" />
              <h3 className="text-xl text-wed-mulberry">Upgrade for faster results</h3>
              <p className="max-w-md text-sm text-zinc-500">
                Diamond and Rose Gold members get 3x more profile views and priority placement in search results.
              </p>
              <ComingSoon triggerClassName="inline-flex h-11 items-center justify-center rounded-full bg-wed-gold px-6 text-sm font-semibold text-wed-brown hover:bg-wed-gold/90">
                View Upgrade Options
              </ComingSoon>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="benefits">
          <Card className="border-wed-rose/30">
            <CardContent className="p-6">
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {MEMBERSHIP_BENEFITS.map((b) => (
                  <li key={b} className="flex items-center gap-2 text-sm text-zinc-700">
                    <Check className="h-4 w-4 text-wed-flamingo" /> {b}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments">
          <div className="flex flex-col gap-3">
            {PAYMENT_HISTORY.map((p) => (
              <Card key={p.id} className="flex flex-col gap-2 border-wed-rose/30 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-wed-mulberry">{p.plan}</p>
                  <p className="text-xs text-zinc-500">{p.date} • {p.invoiceId}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-wed-mulberry">{p.amount}</span>
                  <Badge variant={p.status === "Paid" ? "success" : p.status === "Refunded" ? "info" : "danger"}>{p.status}</Badge>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}
