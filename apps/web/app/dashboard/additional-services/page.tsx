"use client";

import { Gem, Sparkles, HeartHandshake, Compass, Crown } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { Card, CardContent } from "@/components/ui/card";
import { ComingSoon } from "@/components/dashboard/ComingSoon";
import { ADDITIONAL_SERVICES } from "@/lib/demo/matrimony-mock";

const ICONS = [Compass, Crown, HeartHandshake, Sparkles, Gem];

export default function AdditionalServicesPage() {
  return (
    <>
      <ModuleHeader icon={Gem} title="Additional Services" description="Specialist support to help you find and build the right relationship." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ADDITIONAL_SERVICES.map((service, i) => {
          const Icon = ICONS[i % ICONS.length];
          return (
            <Card key={service.id} className="flex flex-col border-wed-rose/30">
              <CardContent className="flex flex-1 flex-col gap-3 p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-wed-blush text-wed-flamingo">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="text-base font-semibold text-wed-mulberry">{service.title}</h3>
                <p className="flex-1 text-sm text-zinc-500">{service.description}</p>
                <p className="text-sm font-semibold text-wed-flamingo">{service.price}</p>
                <ComingSoon triggerClassName="inline-flex h-10 w-fit items-center justify-center rounded-full bg-wed-flamingo px-5 text-sm font-semibold text-white hover:bg-wed-raspberry">
                  Enquire Now
                </ComingSoon>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}
