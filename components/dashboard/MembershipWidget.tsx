import { Check, Crown } from "lucide-react";

import type { DemoProfile } from "@/lib/demo/bride-profile";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ComingSoon } from "./ComingSoon";
import { SectionHeading } from "./SectionHeading";

const TIERS: Array<DemoProfile["membershipTier"]> = ["Silver", "Gold", "Diamond", "Rose Gold"];

const BENEFITS = [
  "Unlimited interests & messages",
  "Priority profile visibility",
  "Advanced horoscope matching",
  "Verified contact details access",
];

export function MembershipWidget({ currentTier }: { currentTier: DemoProfile["membershipTier"] }) {
  return (
    <section id="membership-widget">
      <SectionHeading title="Membership" />
      <Card>
        <CardContent className="flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-zinc-400">Current Plan</p>
              <h3 className="flex items-center gap-2 text-xl font-semibold text-wed-mulberry">
                <Crown className="h-5 w-5 text-wed-gold" /> {currentTier}
              </h3>
            </div>
            <ComingSoon triggerClassName="inline-flex h-10 items-center justify-center rounded-full bg-wed-flamingo px-5 text-sm font-semibold text-white hover:bg-wed-raspberry">
              Upgrade
            </ComingSoon>
          </div>

          <div className="flex flex-wrap gap-2">
            {TIERS.map((tier) => (
              <Badge key={tier} variant={tier === currentTier ? "default" : "secondary"}>
                {tier}
              </Badge>
            ))}
          </div>

          <ul className="grid grid-cols-1 gap-1.5 text-sm text-zinc-600 sm:grid-cols-2">
            {BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-center gap-2">
                <Check className="h-4 w-4 text-wed-flamingo" /> {benefit}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  );
}
