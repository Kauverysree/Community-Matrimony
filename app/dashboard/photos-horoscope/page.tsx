"use client";

import { Camera, Eye, EyeOff, Gem, Lock, Sparkles, Upload } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ComingSoon } from "@/components/dashboard/ComingSoon";
import { PHOTO_REQUESTS, HOROSCOPE_REQUESTS, type AccessRequest } from "@/lib/demo/matrimony-mock";

const STATUS_VARIANT: Record<AccessRequest["status"], "warning" | "success" | "danger"> = {
  Pending: "warning",
  Approved: "success",
  Declined: "danger",
};

function RequestList({ items }: { items: AccessRequest[] }) {
  if (items.length === 0) {
    return <EmptyState icon={Lock} title="No requests" description="Access requests will show up here." />;
  }
  return (
    <div className="flex flex-col gap-3">
      {items.map((r) => (
        <Card key={r.id} className="flex items-center justify-between border-wed-rose/30 p-4">
          <div>
            <p className="text-sm font-medium text-wed-mulberry">{r.name}</p>
            <p className="text-xs text-zinc-500">Requested {r.requestedOn}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={STATUS_VARIANT[r.status]}>{r.status}</Badge>
            {r.status === "Pending" && (
              <>
                <ComingSoon triggerClassName="inline-flex items-center rounded-full border border-wed-rose/50 px-3 py-1.5 text-xs font-medium text-wed-mulberry hover:bg-wed-blush">
                  Approve
                </ComingSoon>
                <ComingSoon triggerClassName="inline-flex items-center rounded-full border border-wed-rose/50 px-3 py-1.5 text-xs font-medium text-wed-mulberry hover:bg-wed-blush">
                  Decline
                </ComingSoon>
              </>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}

export default function PhotosHoroscopePage() {
  return (
    <>
      <ModuleHeader icon={Camera} title="Photo & Horoscope" description="Manage access requests, complete your uploads, and control your privacy." />

      <StatTileRow>
        <StatTile icon={Camera} label="Photo Requests" value={PHOTO_REQUESTS.length} />
        <StatTile icon={Sparkles} label="Horoscope Requests" value={HOROSCOPE_REQUESTS.length} />
        <StatTile icon={Upload} label="Photos Uploaded" value="4 / 8" />
        <StatTile icon={Gem} label="Horoscope" value="Uploaded" />
      </StatTileRow>

      <Tabs defaultValue="photo-requests">
        <TabsList>
          <TabsTrigger value="photo-requests">Photo Requests</TabsTrigger>
          <TabsTrigger value="horoscope-requests">Horoscope Requests</TabsTrigger>
          <TabsTrigger value="upload-photo">Upload Photo</TabsTrigger>
          <TabsTrigger value="upload-horoscope">Upload Horoscope</TabsTrigger>
          <TabsTrigger value="privacy">Privacy Controls</TabsTrigger>
        </TabsList>

        <TabsContent value="photo-requests">
          <RequestList items={PHOTO_REQUESTS} />
        </TabsContent>
        <TabsContent value="horoscope-requests">
          <RequestList items={HOROSCOPE_REQUESTS} />
        </TabsContent>

        <TabsContent value="upload-photo">
          <Card className="border-wed-rose/30 border-dashed">
            <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
              <Upload className="h-8 w-8 text-wed-rose" />
              <p className="text-sm font-medium text-wed-mulberry">You&apos;ve uploaded 4 of 8 recommended photos</p>
              <p className="max-w-sm text-xs text-zinc-500">Profiles with 6+ clear photos get 4x more responses. Add a few more to stand out.</p>
              <ComingSoon triggerClassName="inline-flex h-10 items-center justify-center rounded-full bg-wed-flamingo px-6 text-sm font-semibold text-white hover:bg-wed-raspberry">
                Upload Photos
              </ComingSoon>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="upload-horoscope">
          <Card className="border-wed-rose/30 border-dashed">
            <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
              <Sparkles className="h-8 w-8 text-wed-rose" />
              <p className="text-sm font-medium text-wed-mulberry">Horoscope details are up to date</p>
              <p className="max-w-sm text-xs text-zinc-500">Upload a horoscope PDF/image or update your birth chart details for better compatibility matching.</p>
              <ComingSoon triggerClassName="inline-flex h-10 items-center justify-center rounded-full bg-wed-flamingo px-6 text-sm font-semibold text-white hover:bg-wed-raspberry">
                Upload Horoscope
              </ComingSoon>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="privacy">
          <Card className="border-wed-rose/30">
            <CardContent className="flex flex-col divide-y divide-wed-rose/15 p-0">
              {[
                { icon: Eye, label: "Show photos to all members", desc: "Turn off to restrict photos to accepted interests only" },
                { icon: EyeOff, label: "Hide profile from my community", desc: "Prevent members from your community from finding you" },
                { icon: Lock, label: "Require approval for horoscope access", desc: "Members must request access before viewing your horoscope" },
              ].map((item, i) => (
                <div key={item.label} className="flex items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3">
                    <item.icon className="h-4 w-4 text-wed-flamingo" />
                    <div>
                      <p className="text-sm font-medium text-wed-brown">{item.label}</p>
                      <p className="text-xs text-zinc-500">{item.desc}</p>
                    </div>
                  </div>
                  <Switch defaultChecked={i !== 0} />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
