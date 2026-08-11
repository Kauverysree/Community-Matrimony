"use client";

import { Check, Lock, Settings, User } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { ComingSoon } from "@/components/dashboard/ComingSoon";
import { PROFILE_SECTIONS } from "@/lib/demo/matrimony-mock";

const SECTION_TABS = [
  { value: "edit-profile", label: "Edit Profile", ids: ["basic"] },
  { value: "preferences", label: "Partner Preferences", ids: ["preferences"] },
  { value: "photos", label: "Manage Photos", ids: ["photos"] },
  { value: "horoscope", label: "Horoscope", ids: ["horoscope"] },
  { value: "education", label: "Education", ids: ["education"] },
  { value: "career", label: "Career", ids: ["career"] },
  { value: "family", label: "Family", ids: ["family"] },
  { value: "lifestyle", label: "Lifestyle", ids: ["lifestyle"] },
];

export default function MyProfilePage() {
  const complete = PROFILE_SECTIONS.filter((s) => s.complete).length;
  const overall = Math.round(PROFILE_SECTIONS.reduce((sum, s) => sum + s.progress, 0) / PROFILE_SECTIONS.length);

  return (
    <>
      <ModuleHeader icon={User} title="My Profile" description="Complete every section for maximum visibility and better matches." />

      <StatTileRow>
        <StatTile icon={Check} label="Sections Complete" value={`${complete} / ${PROFILE_SECTIONS.length}`} />
        <StatTile icon={User} label="Overall Completion" value={`${overall}%`} />
        <StatTile icon={Settings} label="Profile Status" value="Active" />
        <StatTile icon={Lock} label="Visibility" value="All Members" />
      </StatTileRow>

      <Card className="border-wed-rose/30">
        <CardContent className="flex flex-col gap-2 p-5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-wed-mulberry">Profile completion</span>
            <span className="text-wed-flamingo">{overall}%</span>
          </div>
          <Progress value={overall} />
        </CardContent>
      </Card>

      <Tabs defaultValue="edit-profile">
        <TabsList className="flex-wrap">
          {SECTION_TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>
          ))}
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="privacy">Privacy Settings</TabsTrigger>
        </TabsList>

        {SECTION_TABS.map((t) => {
          const section = PROFILE_SECTIONS.find((s) => t.ids.includes(s.id));
          return (
            <TabsContent key={t.value} value={t.value}>
              <Card className="border-wed-rose/30">
                <CardContent className="flex flex-col gap-4 p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-wed-mulberry">{t.label}</h3>
                      <p className="text-xs text-zinc-500">{section?.description}</p>
                    </div>
                    <span className="text-sm font-semibold text-wed-flamingo">{section?.progress ?? 0}%</span>
                  </div>
                  <Progress value={section?.progress ?? 0} />
                  <ComingSoon triggerClassName="inline-flex h-10 w-fit items-center justify-center rounded-full bg-wed-flamingo px-6 text-sm font-semibold text-white hover:bg-wed-raspberry">
                    Edit {t.label}
                  </ComingSoon>
                </CardContent>
              </Card>
            </TabsContent>
          );
        })}

        <TabsContent value="settings">
          <Card className="border-wed-rose/30">
            <CardContent className="flex flex-col divide-y divide-wed-rose/15 p-0">
              {[
                { label: "Email notifications", desc: "Receive updates about matches and messages via email" },
                { label: "SMS alerts", desc: "Get OTP and important alerts via SMS" },
                { label: "Show online status", desc: "Let other members see when you're active" },
              ].map((item, i) => (
                <div key={item.label} className="flex items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-medium text-wed-brown">{item.label}</p>
                    <p className="text-xs text-zinc-500">{item.desc}</p>
                  </div>
                  <Switch defaultChecked={i !== 2} />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="privacy">
          <Card className="border-wed-rose/30">
            <CardContent className="flex flex-col divide-y divide-wed-rose/15 p-0">
              {[
                { label: "Hide my profile from search engines", desc: "Prevent your profile from showing up in Google search" },
                { label: "Restrict contact details to premium members", desc: "Only paid members can view your phone/email" },
                { label: "Block members from a specific community", desc: "Manage a block list by community or location" },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-medium text-wed-brown">{item.label}</p>
                    <p className="text-xs text-zinc-500">{item.desc}</p>
                  </div>
                  <Switch defaultChecked />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
