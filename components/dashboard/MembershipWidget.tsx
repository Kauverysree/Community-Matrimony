"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Crown, Loader2 } from "lucide-react";

import { getMySubscription, listActivePlans, type Subscription, type SubscriptionPlan } from "@/lib/api/revenue";

export function membershipTierLabel(subscription: Subscription | null): string {
  if (subscription && subscription.status === "active") return subscription.plan_name ?? "Member";
  return "Free";
}

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Current plan + upgrade path from revenue-service (plans, /subscriptions/me).
 * A member with no active subscription is on the Free tier: nothing is
 * assumed or faked about their plan.
 *
 * This is the right half of the dashboard's Horoscope & Membership card (see
 * HoroscopeMembershipCard), so it draws no card of its own.
 */
export function MembershipPanel() {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMySubscription(), listActivePlans()]).then(([sub, activePlans]) => {
      if (cancelled) return;
      setSubscription(sub);
      setPlans(activePlans);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const currentTier = membershipTierLabel(subscription);
  const currentPlan = plans?.find((plan) => plan.id === subscription?.plan_id) ?? null;
  const isActive = subscription?.status === "active";
  const features = currentPlan?.features ?? [];

  return (
    <div id="membership-widget" className="flex min-w-0 flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-heading text-[17px] font-semibold text-wed-mulberry">
            <Crown className="h-[18px] w-[18px] text-wed-gold" strokeWidth={1.6} /> Membership
          </h2>
          <p className="mt-1 flex items-center gap-2 text-[13px] text-member-ink">
            <span className="text-member-muted">Current plan</span>
            {plans === null ? <Loader2 className="h-3.5 w-3.5 animate-spin text-member-muted" /> : <span className="font-semibold text-wed-mulberry">{currentTier}</span>}
          </p>
        </div>
        <Link href="/dashboard/membership" className="btn-brand-gradient inline-flex h-9 shrink-0 items-center justify-center px-5 text-[13px] font-semibold">
          {isActive ? "Manage plan" : "Upgrade"}
        </Link>
      </div>

      {isActive && subscription?.end_date && <p className="text-[12px] text-member-muted">Valid until {formatDate(subscription.end_date)}</p>}
      {subscription && !isActive && <p className="text-[12px] text-member-muted">Last plan {subscription.status}. Renew to restore premium benefits.</p>}

      {plans && plans.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Available plans">
          {[{ id: "free", name: "Free", current: !isActive }, ...plans.map((plan) => ({ id: plan.id, name: plan.name, current: isActive && plan.id === subscription?.plan_id }))].map((plan) => (
            <li
              key={plan.id}
              className={plan.current ? "rounded-full bg-wed-fuchsia px-3 py-1 text-[12px] font-semibold text-white" : "rounded-full bg-wed-blush px-3 py-1 text-[12px] text-wed-mulberry"}
            >
              {plan.name}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto">
        {features.length > 0 ? (
          <ul className="grid grid-cols-1 gap-x-4 gap-y-1 text-[12.5px] text-member-ink sm:grid-cols-2">
            {features.map((benefit) => (
              <li key={benefit} className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 shrink-0 text-wed-fuchsia" /> <span className="truncate">{benefit}</span>
              </li>
            ))}
          </ul>
        ) : plans && plans.length > 0 && !isActive ? (
          <p className="text-[12.5px] leading-snug text-member-ink">
            Plans start at {plans[0].currency} {plans[0].price}. Unlock unlimited interests, messaging and contact details.
          </p>
        ) : plans && plans.length === 0 ? (
          <p className="text-[12.5px] text-member-muted">Membership plans will be announced soon.</p>
        ) : null}
      </div>
    </div>
  );
}
