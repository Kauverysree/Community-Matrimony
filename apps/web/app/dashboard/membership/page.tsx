"use client";

import * as React from "react";
import { Check, Crown, IndianRupee, RefreshCw, Shield } from "lucide-react";
import { toast } from "sonner";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/lib/stores/auth-store";
import {
  createCheckoutOrder,
  extractApiErrorMessage,
  getMyPayments,
  getMySubscription,
  listActivePlans,
  verifyPayment,
  type Payment,
  type Subscription,
  type SubscriptionPlan,
} from "@/lib/api/revenue";
import { openRazorpayCheckout, type RazorpaySuccessResponse } from "@/lib/payments/razorpay";

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

function formatDate(value: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function daysUntil(value: string | null): number | null {
  if (!value) return null;
  const diffMs = new Date(value).getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / 86_400_000));
}

export default function MembershipPage() {
  const user = useAuthStore((s) => s.user);
  const [activeTab, setActiveTab] = React.useState("status");
  const [plans, setPlans] = React.useState<SubscriptionPlan[]>([]);
  const [subscription, setSubscription] = React.useState<Subscription | null>(null);
  const [payments, setPayments] = React.useState<Payment[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [checkingOutPlanId, setCheckingOutPlanId] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    try {
      const [plansData, subscriptionData, paymentsData] = await Promise.all([
        listActivePlans(),
        getMySubscription(),
        getMyPayments(),
      ]);
      setPlans(plansData);
      setSubscription(subscriptionData);
      setPayments(paymentsData);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const isActive = subscription?.status === "active" && (daysUntil(subscription.end_date) ?? 0) > 0;
  const currentPlan = plans.find((p) => p.id === subscription?.plan_id);

  async function handleChoosePlan(plan: SubscriptionPlan) {
    setCheckingOutPlanId(plan.id);
    try {
      // Only plan_id is ever sent - the backend looks up the real price in
      // PostgreSQL itself; this request never carries an amount.
      const order = await createCheckoutOrder(plan.id);
      await openRazorpayCheckout({
        key: order.razorpay_key_id,
        amount: order.amount,
        currency: order.currency,
        order_id: order.order_id,
        name: "Community Matrimony",
        description: `${order.plan_name} Membership`,
        prefill: { email: user?.email, contact: user?.phone ?? undefined },
        theme: { color: "#B23A6B" },
        handler: (response: RazorpaySuccessResponse) => {
          void (async () => {
            try {
              await verifyPayment(response);
              toast.success(`${plan.name} membership activated!`);
              await loadData();
              setActiveTab("status");
            } catch (error) {
              toast.error(extractApiErrorMessage(error, "Payment verification failed"));
            } finally {
              setCheckingOutPlanId(null);
            }
          })();
        },
        modal: { ondismiss: () => setCheckingOutPlanId(null) },
      });
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not start checkout - please try again"));
      setCheckingOutPlanId(null);
    }
  }

  const contactsRemaining = subscription ? "Unlimited" : "0";

  return (
    <>
      <ModuleHeader icon={Shield} title="Membership" description="Manage your plan, unlock benefits and review your billing history." />

      <StatTileRow>
        <StatTile icon={Crown} label="Current Plan" value={currentPlan?.name ?? "Free"} />
        <StatTile icon={RefreshCw} label="Renews In" value={isActive ? `${daysUntil(subscription!.end_date)} days` : "-"} />
        <StatTile icon={IndianRupee} label="Contacts" value={isActive ? contactsRemaining : "Limited"} />
        <StatTile icon={Check} label="Status" value={isActive ? "Active" : "Inactive"} />
      </StatTileRow>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="status">Membership Status</TabsTrigger>
          <TabsTrigger value="plans">Membership Plan</TabsTrigger>
          <TabsTrigger value="benefits">Benefits</TabsTrigger>
          <TabsTrigger value="payments">Payment History</TabsTrigger>
        </TabsList>

        <TabsContent value="status">
          <Card>
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
              {isActive && currentPlan ? (
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.2em] text-zinc-400">Active Plan</p>
                  <h3 className="flex items-center gap-2 text-2xl font-semibold text-wed-mulberry">
                    <Crown className="h-5 w-5 text-wed-gold" /> {currentPlan.name} Membership
                  </h3>
                  <p className="mt-1 text-sm text-zinc-500">Valid until {formatDate(subscription!.end_date)}</p>
                </div>
              ) : (
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.2em] text-zinc-400">No Active Plan</p>
                  <h3 className="text-2xl font-semibold text-wed-mulberry">You&apos;re on the Free plan</h3>
                  <p className="mt-1 text-sm text-zinc-500">Choose a membership plan to unlock premium features.</p>
                </div>
              )}
              <button
                onClick={() => setActiveTab("plans")}
                className="inline-flex h-10 items-center justify-center rounded-full bg-wed-gold px-5 text-sm font-semibold text-wed-brown hover:bg-wed-gold/90"
              >
                {isActive ? "Change Plan" : "View Plans"}
              </button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="plans">
          {loading ? (
            <p className="text-sm text-zinc-500">Loading plans…</p>
          ) : plans.length === 0 ? (
            <p className="text-sm text-zinc-500">No membership plans are available right now.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {plans.map((plan) => {
                const isCurrent = isActive && plan.id === subscription?.plan_id;
                return (
                  <Card key={plan.id} className={isCurrent ? "border-wed-gold ring-2 ring-wed-gold/40" : "border-wed-rose/30"}>
                    <CardContent className="flex flex-col gap-3 p-5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-semibold text-wed-mulberry">{plan.name}</h3>
                        {isCurrent && <Badge variant="success">Current</Badge>}
                      </div>
                      <p className="text-2xl font-semibold text-wed-mulberry">{formatCurrency(plan.price, plan.currency)}</p>
                      <p className="text-xs text-zinc-500">{plan.duration_days} days</p>
                      {plan.description && <p className="text-xs text-zinc-500">{plan.description}</p>}
                      <ul className="flex flex-col gap-1.5 text-xs text-zinc-600">
                        {plan.features.map((f) => (
                          <li key={f} className="flex items-start gap-1.5">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-wed-flamingo" /> {f}
                          </li>
                        ))}
                      </ul>
                      <button
                        onClick={() => handleChoosePlan(plan)}
                        disabled={isCurrent || checkingOutPlanId === plan.id}
                        className="mt-auto inline-flex h-9 w-full items-center justify-center rounded-full bg-wed-flamingo text-sm font-semibold text-white hover:bg-wed-raspberry disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isCurrent ? "Current Plan" : checkingOutPlanId === plan.id ? "Opening Checkout…" : "Choose Plan"}
                      </button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="benefits">
          <Card className="border-wed-rose/30">
            <CardContent className="p-6">
              {plans.length === 0 ? (
                <p className="text-sm text-zinc-500">Benefits will appear once membership plans are configured.</p>
              ) : (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {Array.from(new Set(plans.flatMap((p) => p.features))).map((b) => (
                    <li key={b} className="flex items-center gap-2 text-sm text-zinc-700">
                      <Check className="h-4 w-4 text-wed-flamingo" /> {b}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments">
          <div className="flex flex-col gap-3">
            {payments.length === 0 ? (
              <p className="text-sm text-zinc-500">No payments yet.</p>
            ) : (
              payments.map((p) => (
                <Card key={p.id} className="flex flex-col gap-2 border-wed-rose/30 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-wed-mulberry">{p.razorpay_payment_id ?? p.id}</p>
                    <p className="text-xs text-zinc-500">{formatDate(p.payment_date ?? p.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-wed-mulberry">{formatCurrency(p.amount, p.currency)}</span>
                    <Badge variant={p.status === "success" ? "success" : p.status === "failed" ? "danger" : "info"}>
                      {p.status}
                    </Badge>
                  </div>
                </Card>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}
