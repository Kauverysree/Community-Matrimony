"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Save, X, History, FileClock } from "lucide-react";

import type { Profile } from "@/lib/admin/dummy-data";
import { buildProfileExtras } from "@/lib/admin/profile-extras";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { FormField } from "@/components/admin/profiles/wizard/FormField";
import { FileUploadField } from "@/components/admin/uploads/FileUploadField";

const VERSIONS = [
  { version: "v4", date: "2026-07-20", author: "Self" , note: "Updated occupation & income" },
  { version: "v3", date: "2026-06-01", author: "System", note: "Subscription upgraded" },
  { version: "v2", date: "2026-05-15", author: "Admin Rekha", note: "Verified documents, corrected DOB" },
  { version: "v1", date: profileRegisteredFallback(), author: "Self", note: "Profile created" },
];

function profileRegisteredFallback() {
  return "2026-01-10";
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

export function ProfileEditView({ profile }: { profile: Profile }) {
  const router = useRouter();
  const extras = buildProfileExtras(profile);
  const basePath = profile.gender === "bride" ? "/admin/brides" : "/admin/grooms";
  const label = profile.gender === "bride" ? "Bride Management" : "Groom Management";
  const [historyOpen, setHistoryOpen] = React.useState(false);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success("Profile updated successfully");
    router.push(`${basePath}/${profile.id}`);
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label, href: basePath }, { label: profile.name, href: `${basePath}/${profile.id}` }, { label: "Edit" }]} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Edit Profile</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{profile.name} · {profile.profileId}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setHistoryOpen(true)}>
          <History className="h-4 w-4" /> Version History
        </Button>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <Tabs defaultValue="personal">
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="personal">Personal</TabsTrigger>
            <TabsTrigger value="contact">Contact</TabsTrigger>
            <TabsTrigger value="education">Education</TabsTrigger>
            <TabsTrigger value="family">Family</TabsTrigger>
            <TabsTrigger value="preference">Partner Preference</TabsTrigger>
            <TabsTrigger value="uploads">Documents</TabsTrigger>
          </TabsList>

          <TabsContent value="personal">
            <Card><CardContent className="p-6"><Grid>
              <FormField label="Name" required><Input defaultValue={profile.name} required /></FormField>
              <FormField label="Date of Birth"><Input type="date" defaultValue={profile.dob} /></FormField>
              <FormField label="Height"><Input defaultValue={profile.height} /></FormField>
              <FormField label="Marital Status">
                <Select defaultValue={profile.maritalStatus}><option>{profile.maritalStatus}</option><option>Never Married</option><option>Divorced</option></Select>
              </FormField>
              <FormField label="Mother Tongue"><Input defaultValue={profile.motherTongue} /></FormField>
              <FormField label="Community"><Input defaultValue={profile.community} /></FormField>
              <FormField label="Religion"><Input defaultValue={profile.religion} /></FormField>
              <FormField label="Caste"><Input defaultValue={profile.caste} /></FormField>
              <FormField label="Sub Caste"><Input defaultValue={profile.subCaste} /></FormField>
            </Grid></CardContent></Card>
          </TabsContent>

          <TabsContent value="contact">
            <Card><CardContent className="flex flex-col gap-5 p-6">
              <Grid>
                <FormField label="Mobile"><Input defaultValue={profile.phone} /></FormField>
                <FormField label="Email"><Input type="email" defaultValue={profile.email} /></FormField>
                <FormField label="State"><Input defaultValue={profile.state} /></FormField>
                <FormField label="District"><Input defaultValue={profile.district} /></FormField>
                <FormField label="City"><Input defaultValue={profile.city} /></FormField>
              </Grid>
              <FormField label="Address"><Textarea placeholder="Door No, Street, Area" /></FormField>
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="education">
            <Card><CardContent className="p-6"><Grid>
              <FormField label="Qualification"><Input defaultValue={profile.education} /></FormField>
              <FormField label="Occupation"><Input defaultValue={profile.occupation} /></FormField>
              <FormField label="Company"><Input defaultValue={profile.company} /></FormField>
              <FormField label="Annual Income"><Input defaultValue={profile.income} /></FormField>
            </Grid></CardContent></Card>
          </TabsContent>

          <TabsContent value="family">
            <Card><CardContent className="p-6"><Grid>
              <FormField label="Father's Name"><Input defaultValue={extras.father} /></FormField>
              <FormField label="Mother's Name"><Input defaultValue={extras.mother} /></FormField>
              <FormField label="Father's Occupation"><Input defaultValue={extras.fatherOccupation} /></FormField>
              <FormField label="Mother's Occupation"><Input defaultValue={extras.motherOccupation} /></FormField>
              <FormField label="Siblings"><Input defaultValue={extras.siblings} /></FormField>
              <FormField label="Family Type"><Input defaultValue={extras.familyType} /></FormField>
              <FormField label="Family Status"><Input defaultValue={extras.familyStatus} /></FormField>
              <FormField label="Native Place"><Input defaultValue={extras.nativePlace} /></FormField>
            </Grid></CardContent></Card>
          </TabsContent>

          <TabsContent value="preference">
            <Card><CardContent className="p-6"><Grid>
              <FormField label="Age Range"><Input defaultValue={extras.partnerPreference.ageRange} /></FormField>
              <FormField label="Height"><Input defaultValue={extras.partnerPreference.height} /></FormField>
              <FormField label="Education"><Input defaultValue={extras.partnerPreference.education} /></FormField>
              <FormField label="Occupation"><Input defaultValue={extras.partnerPreference.occupation} /></FormField>
              <FormField label="Community"><Input defaultValue={extras.partnerPreference.community} /></FormField>
              <FormField label="Religion"><Input defaultValue={extras.partnerPreference.religion} /></FormField>
              <FormField label="Marital Status"><Input defaultValue={extras.partnerPreference.maritalStatus} /></FormField>
              <FormField label="Country"><Input defaultValue={extras.partnerPreference.country} /></FormField>
            </Grid></CardContent></Card>
          </TabsContent>

          <TabsContent value="uploads">
            <Card><CardContent className="grid grid-cols-1 gap-6 p-6 sm:grid-cols-2">
              <FileUploadField label="Profile Picture" accept="image/*" />
              <FileUploadField label="Aadhaar Card" accept="image/*,.pdf" />
              <FileUploadField label="PAN Card" accept="image/*,.pdf" />
              <FileUploadField label="Horoscope" accept="image/*,.pdf" />
            </CardContent></Card>
          </TabsContent>
        </Tabs>

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.push(`${basePath}/${profile.id}`)}>
            <X className="h-4 w-4" /> Cancel
          </Button>
          <Button type="button" variant="outline" onClick={() => toast.success("Draft saved")}>
            <Save className="h-4 w-4" /> Save Draft
          </Button>
          <Button type="submit">
            <Save className="h-4 w-4" /> Save Changes
          </Button>
        </div>
      </form>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent onClose={() => setHistoryOpen(false)}>
          <DialogHeader>
            <DialogTitle>Version History</DialogTitle>
            <DialogDescription>Past edits made to this profile</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            {VERSIONS.map((v) => (
              <div key={v.version} className="flex items-start gap-3 rounded-lg border border-admin-border p-3">
                <FileClock className="mt-0.5 h-4 w-4 shrink-0 text-admin-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-zinc-800 dark:text-zinc-100">{v.version} · {v.note}</p>
                  <p className="text-xs text-zinc-400">{v.date} by {v.author}</p>
                </div>
                <Button size="sm" variant="outline">Restore</Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
