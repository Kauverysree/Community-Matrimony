"use client";

import { useState } from "react";
import { BookmarkPlus, History, Search as SearchIcon, SlidersHorizontal } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { ProfileRow } from "@/components/dashboard/shared/ProfileRow";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ComingSoon } from "@/components/dashboard/ComingSoon";
import { SAVED_SEARCHES, RECENTLY_SEARCHED_PROFILES } from "@/lib/demo/matrimony-mock";

export default function SearchPage() {
  const [profileId, setProfileId] = useState("");

  return (
    <>
      <ModuleHeader icon={SearchIcon} title="Search" description="Find your ideal match with basic, advanced, or profile ID search." />

      <StatTileRow>
        <StatTile icon={BookmarkPlus} label="Saved Searches" value={SAVED_SEARCHES.length} />
        <StatTile icon={History} label="Recently Searched" value={RECENTLY_SEARCHED_PROFILES.length} />
        <StatTile icon={SlidersHorizontal} label="Active Filters" value={0} />
        <StatTile icon={SearchIcon} label="New Results" value={SAVED_SEARCHES.reduce((s, x) => s + x.newMatches, 0)} />
      </StatTileRow>

      <Tabs defaultValue="basic">
        <TabsList>
          <TabsTrigger value="basic">Basic Search</TabsTrigger>
          <TabsTrigger value="advanced">Advanced Search</TabsTrigger>
          <TabsTrigger value="by-id">Search by ID</TabsTrigger>
          <TabsTrigger value="saved">Saved Searches</TabsTrigger>
          <TabsTrigger value="recent">Recently Searched</TabsTrigger>
        </TabsList>

        <TabsContent value="basic">
          <Card className="border-wed-rose/30">
            <CardContent className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex flex-col gap-1.5">
                <Label>Age Range</Label>
                <div className="flex items-center gap-2">
                  <Input placeholder="From" />
                  <Input placeholder="To" />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Religion</Label>
                <Input placeholder="e.g. Hindu" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Mother Tongue</Label>
                <Input placeholder="e.g. Tamil" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Location</Label>
                <Input placeholder="City / State" />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <ComingSoon triggerClassName="inline-flex h-10 items-center justify-center rounded-full bg-wed-flamingo px-6 text-sm font-semibold text-white hover:bg-wed-raspberry">
                  Search Profiles
                </ComingSoon>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="advanced">
          <Card className="border-wed-rose/30">
            <CardContent className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
              {["Education", "Profession", "Annual Income", "Star / Rasi", "Height Range", "Community", "Marital Status", "Diet", "Employment Type"].map((field) => (
                <div key={field} className="flex flex-col gap-1.5">
                  <Label>{field}</Label>
                  <Input placeholder={`Select ${field.toLowerCase()}`} />
                </div>
              ))}
              <div className="sm:col-span-2 lg:col-span-3 flex gap-2">
                <ComingSoon triggerClassName="inline-flex h-10 items-center justify-center rounded-full bg-wed-flamingo px-6 text-sm font-semibold text-white hover:bg-wed-raspberry">
                  Apply Filters
                </ComingSoon>
                <ComingSoon triggerClassName="inline-flex h-10 items-center justify-center rounded-full border border-wed-rose px-6 text-sm font-semibold text-wed-mulberry hover:bg-wed-blush">
                  Save This Search
                </ComingSoon>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="by-id">
          <Card className="border-wed-rose/30">
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-end">
              <div className="flex flex-1 flex-col gap-1.5">
                <Label htmlFor="profile-id">Profile ID</Label>
                <Input id="profile-id" placeholder="e.g. CM123456" value={profileId} onChange={(e) => setProfileId(e.target.value)} />
              </div>
              <ComingSoon triggerClassName="inline-flex h-10 items-center justify-center rounded-full bg-wed-flamingo px-6 text-sm font-semibold text-white hover:bg-wed-raspberry">
                Find Profile
              </ComingSoon>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="saved">
          {SAVED_SEARCHES.length === 0 ? (
            <EmptyState icon={BookmarkPlus} title="No saved searches" description="Save a search to get notified about new matching profiles." />
          ) : (
            <div className="flex flex-col gap-3">
              {SAVED_SEARCHES.map((s) => (
                <Card key={s.id} className="flex flex-col gap-2 border-wed-rose/30 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-wed-mulberry">{s.name}</p>
                    <p className="text-xs text-zinc-500">{s.criteria}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-wed-flamingo">{s.newMatches} new</span>
                    <Button variant="outline" size="sm">Run Search</Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="recent">
          {RECENTLY_SEARCHED_PROFILES.length === 0 ? (
            <EmptyState icon={History} title="Nothing searched yet" description="Profiles you view via search will show up here." />
          ) : (
            <div className="flex flex-col gap-3">
              {RECENTLY_SEARCHED_PROFILES.map((p) => (
                <ProfileRow key={p.id} profile={p} />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}
