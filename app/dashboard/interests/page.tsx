"use client";

import { Check, Clock, Star, ThumbsDown, ThumbsUp } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { ProfileRow } from "@/components/dashboard/shared/ProfileRow";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ALL_INTERESTS, RECEIVED_INTERESTS, SENT_INTERESTS, type InterestEntry } from "@/lib/demo/matrimony-mock";

const STATUS_VARIANT: Record<InterestEntry["status"], "warning" | "success" | "danger"> = {
  Pending: "warning",
  Accepted: "success",
  Declined: "danger",
};

function InterestList({ items, emptyLabel }: { items: InterestEntry[]; emptyLabel: string }) {
  if (items.length === 0) {
    return <EmptyState icon={Star} title="Nothing here yet" description={emptyLabel} />;
  }
  return (
    <div className="flex flex-col gap-3">
      {items.map((entry) => (
        <ProfileRow
          key={entry.id}
          profile={entry.profile}
          meta={`${entry.direction === "received" ? "Received" : "Sent"} • ${entry.sentOn}`}
          badge={{ label: entry.status, variant: STATUS_VARIANT[entry.status] }}
          actions={entry.status === "Pending" ? (entry.direction === "received" ? ["Accept", "Decline"] : ["Withdraw"]) : ["View Profile"]}
        />
      ))}
    </div>
  );
}

export default function InterestsPage() {
  const pending = ALL_INTERESTS.filter((i) => i.status === "Pending");
  const accepted = ALL_INTERESTS.filter((i) => i.status === "Accepted");
  const declined = ALL_INTERESTS.filter((i) => i.status === "Declined");

  return (
    <>
      <ModuleHeader icon={Star} title="Interests" description="Track interests you've sent and received, and respond in one place." />

      <StatTileRow>
        <StatTile icon={Clock} label="Pending" value={pending.length} />
        <StatTile icon={ThumbsUp} label="Accepted" value={accepted.length} />
        <StatTile icon={ThumbsDown} label="Declined" value={declined.length} />
        <StatTile icon={Check} label="Total" value={ALL_INTERESTS.length} />
      </StatTileRow>

      <Tabs defaultValue="received">
        <TabsList>
          <TabsTrigger value="received">Received</TabsTrigger>
          <TabsTrigger value="sent">Sent</TabsTrigger>
          <TabsTrigger value="accepted">Accepted</TabsTrigger>
          <TabsTrigger value="declined">Declined</TabsTrigger>
          <TabsTrigger value="pending">Pending</TabsTrigger>
        </TabsList>

        <TabsContent value="received">
          <InterestList items={RECEIVED_INTERESTS} emptyLabel="No one has expressed interest yet — keep your profile updated!" />
        </TabsContent>
        <TabsContent value="sent">
          <InterestList items={SENT_INTERESTS} emptyLabel="You haven't sent any interests yet." />
        </TabsContent>
        <TabsContent value="accepted">
          <InterestList items={accepted} emptyLabel="Accepted interests will appear here." />
        </TabsContent>
        <TabsContent value="declined">
          <InterestList items={declined} emptyLabel="Declined interests will appear here." />
        </TabsContent>
        <TabsContent value="pending">
          <InterestList items={pending} emptyLabel="No pending interests right now." />
        </TabsContent>
      </Tabs>
    </>
  );
}
