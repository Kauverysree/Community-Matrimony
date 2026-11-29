"use client";

import { CalendarDays, MapPin, Sparkles, Star, Store } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ComingSoon } from "@/components/dashboard/ComingSoon";
import { WEDDING_VENDORS, MUHURTHAM_DATES } from "@/lib/demo/matrimony-mock";

const CATEGORIES = Object.keys(WEDDING_VENDORS);
const totalVendors = Object.values(WEDDING_VENDORS).reduce((sum, v) => sum + v.length, 0);

function VendorGrid({ category }: { category: string }) {
  const vendors = WEDDING_VENDORS[category] ?? [];
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {vendors.map((v) => (
        <Card key={v.id} className="border-wed-rose/30">
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base text-wed-mulberry">{v.name}</h3>
              <Badge variant="secondary">{v.priceRange}</Badge>
            </div>
            <p className="flex items-center gap-1 text-xs text-zinc-500">
              <MapPin className="h-3.5 w-3.5" /> {v.location}
            </p>
            <p className="flex items-center gap-1 text-xs text-wed-gold">
              <Star className="h-3.5 w-3.5 fill-wed-gold" /> {v.rating.toFixed(1)} rating
            </p>
            <ComingSoon triggerClassName="mt-2 inline-flex h-9 w-fit items-center justify-center rounded-full border border-wed-rose/50 px-4 text-xs font-medium text-wed-mulberry hover:bg-wed-blush">
              Contact Vendor
            </ComingSoon>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function WeddingServicesPage() {
  return (
    <>
      <ModuleHeader icon={Sparkles} title="Wedding Services" description="Book trusted vendors for every part of your big day, in one place." />

      <StatTileRow>
        <StatTile icon={Store} label="Vendor Categories" value={CATEGORIES.length} />
        <StatTile icon={Sparkles} label="Listed Vendors" value={totalVendors} />
        <StatTile icon={CalendarDays} label="Upcoming Muhurtham" value={MUHURTHAM_DATES[0]?.date ?? "-"} />
        <StatTile icon={Star} label="Avg. Rating" value="4.6" />
      </StatTileRow>

      <Tabs defaultValue={CATEGORIES[0]}>
        <TabsList className="flex-wrap">
          {CATEGORIES.map((c) => (
            <TabsTrigger key={c} value={c}>{c}</TabsTrigger>
          ))}
          <TabsTrigger value="muhurtham">Muhurtham Dates</TabsTrigger>
        </TabsList>

        {CATEGORIES.map((c) => (
          <TabsContent key={c} value={c}>
            <VendorGrid category={c} />
          </TabsContent>
        ))}

        <TabsContent value="muhurtham">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MUHURTHAM_DATES.map((m) => (
              <Card key={m.id} className="border-wed-rose/30">
                <CardContent className="flex flex-col gap-1 p-5">
                  <p className="flex items-center gap-1.5 text-base font-semibold text-wed-mulberry">
                    <CalendarDays className="h-4 w-4" /> {m.date}
                  </p>
                  <p className="text-xs text-zinc-500">{m.tithi} • {m.nakshatra}</p>
                  <Badge variant={m.rating === "Excellent" ? "success" : "warning"} className="mt-2 w-fit">{m.rating}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}
