"use client";

import { Heart, MapPin, Quote, Trophy } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTileRow } from "@/components/dashboard/shared/StatTile";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SUCCESS_STORIES, TESTIMONIALS, SUCCESS_STATS } from "@/lib/demo/matrimony-mock";

export default function SuccessStoriesPage() {
  const featured = SUCCESS_STORIES.filter((s) => s.featured);

  return (
    <>
      <ModuleHeader icon={Trophy} title="Success Stories" description="Real couples who found each other on Community Matrimony." />

      <StatTileRow>
        {SUCCESS_STATS.map((s) => (
          <Card key={s.label} className="flex flex-col items-center gap-1 border-wed-rose/30 p-4 text-center">
            <p className="text-xl font-semibold text-wed-mulberry">{s.value}</p>
            <p className="text-xs text-zinc-500">{s.label}</p>
          </Card>
        ))}
      </StatTileRow>

      <Tabs defaultValue="stories">
        <TabsList>
          <TabsTrigger value="stories">Marriage Stories</TabsTrigger>
          <TabsTrigger value="testimonials">Testimonials</TabsTrigger>
          <TabsTrigger value="featured">Featured Couples</TabsTrigger>
        </TabsList>

        <TabsContent value="stories">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {SUCCESS_STORIES.map((s) => (
              <Card key={s.id} className="overflow-hidden border-wed-rose/30">
                <div className="flex h-28 items-center justify-center gap-2 bg-gradient-to-br from-wed-blush to-wed-petal">
                  <Heart className="h-5 w-5 fill-wed-flamingo text-wed-flamingo" />
                  <span className="text-xl text-wed-mulberry">{s.couple}</span>
                </div>
                <CardContent className="flex flex-col gap-2 p-5">
                  <p className="flex items-center gap-1 text-xs text-zinc-500">
                    <MapPin className="h-3.5 w-3.5" /> {s.location} • Married {s.marriedOn}
                  </p>
                  <p className="flex gap-1.5 text-sm italic text-zinc-600">
                    <Quote className="h-4 w-4 shrink-0 text-wed-rose" /> {s.quote}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="testimonials">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <Card key={t.id} className="border-wed-rose/30 p-5">
                <Quote className="h-5 w-5 text-wed-rose" />
                <p className="mt-2 text-sm text-zinc-600">{t.text}</p>
                <p className="mt-3 text-xs font-medium text-wed-mulberry">— {t.name}</p>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="featured">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {featured.map((s) => (
              <Card key={s.id} className="flex items-center gap-4 border-wed-rose/30 p-5">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-wed-flamingo to-wed-gold text-white">
                  <Heart className="h-6 w-6 fill-white" />
                </span>
                <div>
                  <p className="text-base font-semibold text-wed-mulberry">{s.couple}</p>
                  <p className="text-xs text-zinc-500">{s.location} • {s.marriedOn}</p>
                  <Badge variant="secondary" className="mt-1">Featured</Badge>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}
