"use client";

import { AlertTriangle, BadgeCheck, Ban, Flag, Lock, Phone, ShieldCheck } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ComingSoon } from "@/components/dashboard/ComingSoon";
import { SAFETY_STATUS, BLOCKED_USERS, SAFE_MATRIMONY_GUIDELINES } from "@/lib/demo/matrimony-mock";

export default function SafetyTrustPage() {
  const verifiedCount = Object.values(SAFETY_STATUS).filter(Boolean).length;

  return (
    <>
      <ModuleHeader icon={ShieldCheck} title="Safety & Trust" description="Verify your identity, control your privacy, and keep your account secure." />

      <StatTileRow>
        <StatTile icon={BadgeCheck} label="Verifications" value={`${verifiedCount} / 3`} />
        <StatTile icon={Ban} label="Blocked Users" value={BLOCKED_USERS.length} />
        <StatTile icon={Flag} label="Reports Filed" value={0} />
        <StatTile icon={Lock} label="Account Security" value="Strong" />
      </StatTileRow>

      <Tabs defaultValue="mobile">
        <TabsList>
          <TabsTrigger value="mobile">Mobile Verification</TabsTrigger>
          <TabsTrigger value="id">ID Verification</TabsTrigger>
          <TabsTrigger value="report">Report Profile</TabsTrigger>
          <TabsTrigger value="block">Block User</TabsTrigger>
          <TabsTrigger value="privacy">Privacy Controls</TabsTrigger>
          <TabsTrigger value="guidelines">Safety Guidelines</TabsTrigger>
        </TabsList>

        <TabsContent value="mobile">
          <Card className="border-wed-rose/30">
            <CardContent className="flex items-center justify-between gap-4 p-6">
              <div className="flex items-center gap-3">
                <Phone className="h-5 w-5 text-wed-flamingo" />
                <div>
                  <p className="text-sm font-medium text-wed-brown">Mobile Number Verification</p>
                  <p className="text-xs text-zinc-500">+91 98••••••10</p>
                </div>
              </div>
              <Badge variant={SAFETY_STATUS.mobileVerified ? "success" : "warning"}>
                {SAFETY_STATUS.mobileVerified ? "Verified" : "Not Verified"}
              </Badge>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="id">
          <Card className="border-wed-rose/30 border-dashed">
            <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
              <BadgeCheck className="h-8 w-8 text-wed-rose" />
              <p className="text-sm font-medium text-wed-mulberry">Government ID not yet verified</p>
              <p className="max-w-sm text-xs text-zinc-500">Upload a government-issued ID to earn the verified badge and build trust with matches.</p>
              <ComingSoon triggerClassName="inline-flex h-10 items-center justify-center rounded-full bg-wed-flamingo px-6 text-sm font-semibold text-white hover:bg-wed-raspberry">
                Upload ID Document
              </ComingSoon>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="report">
          <Card className="border-wed-rose/30">
            <CardContent className="flex flex-col gap-3 p-6">
              <div className="flex items-center gap-2 text-wed-mulberry">
                <AlertTriangle className="h-4 w-4" />
                <h3 className="text-base font-semibold">Report a Profile</h3>
              </div>
              <p className="text-sm text-zinc-500">Report profiles that request money, share inappropriate content, or violate our guidelines.</p>
              <ComingSoon triggerClassName="inline-flex h-10 w-fit items-center justify-center rounded-full border border-wed-rose px-5 text-sm font-semibold text-wed-mulberry hover:bg-wed-blush">
                Report a Profile
              </ComingSoon>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="block">
          {BLOCKED_USERS.length === 0 ? (
            <EmptyState icon={Ban} title="No blocked users" description="Users you block will appear here." />
          ) : (
            <div className="flex flex-col gap-3">
              {BLOCKED_USERS.map((b) => (
                <Card key={b.id} className="flex items-center justify-between border-wed-rose/30 p-4">
                  <div>
                    <p className="text-sm font-medium text-wed-brown">{b.name}</p>
                    <p className="text-xs text-zinc-500">Blocked {b.blockedOn}</p>
                  </div>
                  <ComingSoon triggerClassName="inline-flex items-center rounded-full border border-wed-rose/50 px-3 py-1.5 text-xs font-medium text-wed-mulberry hover:bg-wed-blush">
                    Unblock
                  </ComingSoon>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="privacy">
          <Card className="border-wed-rose/30">
            <CardContent className="flex flex-col divide-y divide-wed-rose/15 p-0">
              {[
                { label: "Hide contact details until interest is accepted", desc: "Phone & email stay private until you accept an interest" },
                { label: "Only verified members can message me", desc: "Restrict inbound messages to ID-verified profiles" },
              ].map((item, i) => (
                <div key={item.label} className="flex items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-medium text-wed-brown">{item.label}</p>
                    <p className="text-xs text-zinc-500">{item.desc}</p>
                  </div>
                  <Switch defaultChecked={i === 0} />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="guidelines">
          <Card className="border-wed-rose/30">
            <CardContent className="p-6">
              <ul className="flex flex-col gap-3">
                {SAFE_MATRIMONY_GUIDELINES.map((g) => (
                  <li key={g} className="flex items-start gap-2 text-sm text-zinc-600">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-wed-flamingo" /> {g}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
