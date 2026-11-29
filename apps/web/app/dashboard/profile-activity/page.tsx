"use client";

import { Eye, History, Star, Users } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { ProfileRow } from "@/components/dashboard/shared/ProfileRow";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  PROFILE_VIEWERS,
  SHORTLISTED_ME,
  MY_SHORTLIST,
  PROFILES_I_VIEWED,
  RECENTLY_VISITED,
} from "@/lib/demo/matrimony-mock";
import type { MatchProfile } from "@/lib/demo/dashboard-mock";

function ActivityList({ profiles, emptyLabel, actions }: { profiles: MatchProfile[]; emptyLabel: string; actions?: string[] }) {
  if (profiles.length === 0) {
    return <EmptyState icon={Eye} title="No activity yet" description={emptyLabel} />;
  }
  return (
    <div className="flex flex-col gap-3">
      {profiles.map((p) => (
        <ProfileRow key={p.id} profile={p} actions={actions} />
      ))}
    </div>
  );
}

export default function ProfileActivityPage() {
  return (
    <>
      <ModuleHeader icon={Eye} title="Profile Activity" description="See who's interested in your profile and revisit profiles you've engaged with." />

      <StatTileRow>
        <StatTile icon={Eye} label="Viewed My Profile" value={PROFILE_VIEWERS.length} />
        <StatTile icon={Star} label="Shortlisted Me" value={SHORTLISTED_ME.length} />
        <StatTile icon={Users} label="My Shortlist" value={MY_SHORTLIST.length} />
        <StatTile icon={History} label="Recently Visited" value={RECENTLY_VISITED.length} />
      </StatTileRow>

      <Tabs defaultValue="viewed-me">
        <TabsList>
          <TabsTrigger value="viewed-me">Who Viewed Me</TabsTrigger>
          <TabsTrigger value="shortlisted-me">Who Shortlisted Me</TabsTrigger>
          <TabsTrigger value="my-shortlist">My Shortlist</TabsTrigger>
          <TabsTrigger value="i-viewed">Profiles I Viewed</TabsTrigger>
          <TabsTrigger value="recent">Recently Visited</TabsTrigger>
        </TabsList>

        <TabsContent value="viewed-me">
          <ActivityList profiles={PROFILE_VIEWERS} emptyLabel="No one has viewed your profile recently." actions={["View Profile", "Shortlist"]} />
        </TabsContent>
        <TabsContent value="shortlisted-me">
          <ActivityList profiles={SHORTLISTED_ME} emptyLabel="No one has shortlisted you yet." actions={["View Profile", "Express Interest"]} />
        </TabsContent>
        <TabsContent value="my-shortlist">
          <ActivityList profiles={MY_SHORTLIST} emptyLabel="You haven't shortlisted anyone yet." actions={["View Profile", "Remove"]} />
        </TabsContent>
        <TabsContent value="i-viewed">
          <ActivityList profiles={PROFILES_I_VIEWED} emptyLabel="Profiles you view will show up here." />
        </TabsContent>
        <TabsContent value="recent">
          <ActivityList profiles={RECENTLY_VISITED} emptyLabel="No recently visited profiles." />
        </TabsContent>
      </Tabs>
    </>
  );
}
