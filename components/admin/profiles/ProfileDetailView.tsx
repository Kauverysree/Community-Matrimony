"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Pencil,
  CheckCircle2,
  XCircle,
  Ban,
  Trash2,
  Phone,
  Mail,
  MapPin,
  GraduationCap,
  Briefcase,
  ShieldCheck,
  Download,
  FileText,
  Image as ImageIcon,
  Camera,
  FileCheck,
  UserCheck,
} from "lucide-react";

import type { Profile } from "@/lib/admin/dummy-data";
import { buildProfileExtras } from "@/lib/admin/profile-extras";
import { verifySelfie } from "@/lib/api/profiles";
import { extractApiErrorMessage } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar } from "@/components/ui/avatar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { VerificationBadge, StatusBadge, SubscriptionBadge } from "@/components/admin/profiles/ProfileBadges";
import { CompatibilityLauncher } from "@/components/admin/compatibility/CompatibilityLauncher";

const VERIFICATION_ICONS: Record<string, typeof ShieldCheck> = {
  "Selfie Verification": Camera,
  "Document Verification": FileCheck,
  "Individual Account Verification": UserCheck,
};

export function ProfileDetailView({ profile }: { profile: Profile }) {
  const [selfieVerified, setSelfieVerified] = React.useState(profile.selfieVerified ?? false);
  const [verifyingSelfie, setVerifyingSelfie] = React.useState(false);
  const extras = buildProfileExtras({ ...profile, selfieVerified });
  const basePath = profile.gender === "bride" ? "/admin/brides" : "/admin/grooms";
  const label = profile.gender === "bride" ? "Bride Management" : "Groom Management";

  const notify = (action: string) => toast.success(`${action} - ${profile.name}`);

  const handleVerifySelfie = async () => {
    setVerifyingSelfie(true);
    try {
      await verifySelfie(profile.id);
      setSelfieVerified(true);
      toast.success(`Selfie Verification approved - ${profile.name}`);
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not verify this selfie"));
    } finally {
      setVerifyingSelfie(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Breadcrumb items={[{ label, href: basePath }, { label: profile.name }]} />

      <Card className="overflow-hidden">
        <div className="h-28 bg-gradient-to-r from-admin-primary to-admin-gold sm:h-36" />
        <CardContent className="relative -mt-14 flex flex-col gap-4 pb-6 sm:-mt-16 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-end">
            <span className="relative">
              <Avatar src={profile.photo} alt={profile.name} size={112} className="border-4 border-admin-surface shadow-lg" />
              <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-admin-surface shadow">
                <ShieldCheck className={profile.verification === "verified" ? "h-4 w-4 text-pink-500" : "h-4 w-4 text-rose-500"} />
              </span>
            </span>
            <div className="text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">{profile.name}</h1>
                <VerificationBadge status={profile.verification} />
                <StatusBadge status={profile.status} />
              </div>
              <p className="text-muted">
                {profile.profileId} · {profile.age} yrs · {profile.city}, {profile.state}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-2 sm:justify-end">
            <CompatibilityLauncher profile={profile} />
            <Link href={`${basePath}/${profile.id}/edit`} className="inline-flex h-9 items-center gap-2 rounded-md bg-admin-primary px-4 text-sm font-medium text-white hover:bg-admin-primary-dark">
              <Pencil className="h-4 w-4" /> Edit
            </Link>
            <Button size="sm" variant="outline" onClick={() => notify("Approved")}>
              <CheckCircle2 className="h-4 w-4" /> Approve
            </Button>
            <Button size="sm" variant="outline" onClick={() => notify("Rejected")}>
              <XCircle className="h-4 w-4" /> Reject
            </Button>
            <Button size="sm" variant="outline" onClick={() => notify("Suspended")}>
              <Ban className="h-4 w-4" /> Suspend
            </Button>
            <Button size="sm" variant="outline" className="text-rose-600 hover:bg-rose-50" onClick={() => notify("Deleted")}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <InfoStrip icon={Phone} label="Phone" value={profile.phone} />
        <InfoStrip icon={Mail} label="Email" value={profile.email} />
        <InfoStrip icon={MapPin} label="Location" value={`${profile.city}, ${profile.district}`} />
        <InfoStrip icon={GraduationCap} label="Education" value={profile.education} />
        <InfoStrip icon={Briefcase} label="Occupation" value={`${profile.occupation} · ${profile.income}`} />
        <div className="flex items-center gap-3 rounded-xl border border-admin-border bg-admin-surface p-4">
          <SubscriptionBadge tier={profile.subscription} />
          <div className="flex-1">
            <p className="text-xs text-zinc-400">Profile completion</p>
            <Progress value={profile.profileCompletion} />
          </div>
          <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">{profile.profileCompletion}%</span>
        </div>
      </div>

      <Tabs defaultValue="personal">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="personal">Personal</TabsTrigger>
          <TabsTrigger value="family">Family</TabsTrigger>
          <TabsTrigger value="education">Education</TabsTrigger>
          <TabsTrigger value="preference">Partner Preference</TabsTrigger>
          <TabsTrigger value="verification">Verification</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="gallery">Gallery</TabsTrigger>
          <TabsTrigger value="horoscope">Horoscope</TabsTrigger>
          <TabsTrigger value="biodata">Bio Data</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="notes">Admin Notes</TabsTrigger>
        </TabsList>

        <TabsContent value="personal">
          <Card>
            <CardContent className="grid grid-cols-1 gap-x-8 gap-y-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
              <DetailRow label="Date of Birth" value={profile.dob} />
              <DetailRow label="Height" value={profile.height} />
              <DetailRow label="Marital Status" value={profile.maritalStatus} />
              <DetailRow label="Mother Tongue" value={profile.motherTongue} />
              <DetailRow label="Community" value={profile.community} />
              <DetailRow label="Religion" value={profile.religion} />
              <DetailRow label="Caste" value={profile.caste} />
              <DetailRow label="Sub Caste" value={profile.subCaste} />
              <DetailRow label="Registered On" value={profile.registeredOn.slice(0, 10)} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="family">
          <Card>
            <CardContent className="grid grid-cols-1 gap-x-8 gap-y-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
              <DetailRow label="Father's Name" value={extras.father} />
              <DetailRow label="Mother's Name" value={extras.mother} />
              <DetailRow label="Father's Occupation" value={extras.fatherOccupation} />
              <DetailRow label="Mother's Occupation" value={extras.motherOccupation} />
              <DetailRow label="Siblings" value={extras.siblings} />
              <DetailRow label="Family Type" value={extras.familyType} />
              <DetailRow label="Family Status" value={extras.familyStatus} />
              <DetailRow label="Native Place" value={extras.nativePlace} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="education">
          <Card>
            <CardContent className="grid grid-cols-1 gap-x-8 gap-y-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
              <DetailRow label="Qualification" value={profile.education} />
              <DetailRow label="Occupation" value={profile.occupation} />
              <DetailRow label="Company" value={profile.company} />
              <DetailRow label="Annual Income" value={profile.income} />
              <DetailRow label="Work Location" value={profile.city} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="preference">
          <Card>
            <CardContent className="grid grid-cols-1 gap-x-8 gap-y-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
              <DetailRow label="Age Range" value={extras.partnerPreference.ageRange} />
              <DetailRow label="Height" value={extras.partnerPreference.height} />
              <DetailRow label="Education" value={extras.partnerPreference.education} />
              <DetailRow label="Occupation" value={extras.partnerPreference.occupation} />
              <DetailRow label="Community" value={extras.partnerPreference.community} />
              <DetailRow label="Religion" value={extras.partnerPreference.religion} />
              <DetailRow label="Marital Status" value={extras.partnerPreference.maritalStatus} />
              <DetailRow label="Country" value={extras.partnerPreference.country} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="verification">
          <Card>
            <CardContent className="flex flex-col gap-3 p-6">
              {extras.verifications.map((item) => {
                const Icon = VERIFICATION_ICONS[item.label] ?? ShieldCheck;
                const isSelfie = item.label === "Selfie Verification";
                return (
                  <div key={item.label} className="flex items-start justify-between gap-4 rounded-lg border border-admin-border p-3">
                    <div className="flex items-start gap-3">
                      {isSelfie && profile.selfiePhoto ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={profile.selfiePhoto} alt="Captured selfie" className="mt-0.5 h-10 w-10 shrink-0 rounded-md object-cover" />
                      ) : (
                        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-admin-primary" />
                      )}
                      <div>
                        <p className="text-sm font-medium text-zinc-800 dark:text-zinc-100">{item.label}</p>
                        <p className="text-xs text-zinc-400">{item.description}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <Badge variant={item.status === "approved" ? "success" : item.status === "rejected" ? "danger" : "warning"}>
                        {item.status}
                      </Badge>
                      {item.status !== "approved" &&
                        (isSelfie ? (
                          <Button size="sm" variant="outline" onClick={handleVerifySelfie} disabled={verifyingSelfie || !profile.selfiePhoto}>
                            {verifyingSelfie ? "Verifying…" : "Verify"}
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" onClick={() => notify(`${item.label} marked as verified`)}>
                            Verify
                          </Button>
                        ))}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents">
          <Card>
            <CardContent className="flex flex-col gap-3 p-6">
              {extras.documents.map((doc) => (
                <div key={doc.name} className="flex items-center justify-between rounded-lg border border-admin-border p-3">
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-admin-primary" />
                    <div>
                      <p className="text-sm font-medium text-zinc-800 dark:text-zinc-100">{doc.name}</p>
                      <p className="text-xs text-zinc-400">Uploaded {doc.uploadedOn}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={doc.status === "approved" ? "success" : doc.status === "rejected" ? "danger" : "warning"}>
                      {doc.status}
                    </Badge>
                    <Download className="h-4 w-4 cursor-pointer text-zinc-400 hover:text-admin-primary" />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="gallery">
          <Card>
            <CardContent className="grid grid-cols-2 gap-3 p-6 sm:grid-cols-3 lg:grid-cols-5">
              {extras.gallery.map((_, i) => (
                <div
                  key={i}
                  className="flex aspect-square items-center justify-center rounded-xl border border-admin-border bg-gradient-to-br from-admin-primary-light to-admin-surface-2"
                >
                  <ImageIcon className="h-6 w-6 text-admin-primary/50" />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="horoscope">
          <Card>
            <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
              <FileText className="h-10 w-10 text-admin-primary" />
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                {profile.horoscopeUploaded ? "Horoscope.pdf" : "No horoscope uploaded yet"}
              </p>
              {profile.horoscopeUploaded && (
                <Button size="sm" variant="outline">
                  <Download className="h-4 w-4" /> Download
                </Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="biodata">
          <Card>
            <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
              <FileText className="h-10 w-10 text-admin-primary" />
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">BioData_{profile.profileId}.pdf</p>
              <Button size="sm" variant="outline">
                <Download className="h-4 w-4" /> Download
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="timeline">
          <Card>
            <CardContent className="p-6">
              <ol className="relative flex flex-col gap-6 border-l border-admin-border pl-6">
                {extras.timeline.map((event) => (
                  <li key={event.label} className="relative">
                    <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-admin-primary ring-4 ring-admin-primary-light" />
                    <p className="text-sm font-medium text-zinc-800 dark:text-zinc-100">{event.label}</p>
                    <p className="text-xs text-zinc-400">{event.date} · {event.actor}</p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments">
          <Card>
            <CardHeader>
              <CardTitle>Payment & Subscription History</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-left text-sm">
                <thead className="border-y border-admin-border bg-admin-surface-2/60 text-xs uppercase text-zinc-500">
                  <tr>
                    <th className="px-4 py-2.5">Payment ID</th>
                    <th className="px-4 py-2.5">Plan</th>
                    <th className="px-4 py-2.5">Amount</th>
                    <th className="px-4 py-2.5">Method</th>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {extras.payments.map((pay) => (
                    <tr key={pay.id} className="border-b border-admin-border last:border-0">
                      <td className="px-4 py-2.5 font-medium text-zinc-700 dark:text-zinc-200">{pay.id}</td>
                      <td className="px-4 py-2.5">{pay.plan}</td>
                      <td className="px-4 py-2.5">{pay.amount}</td>
                      <td className="px-4 py-2.5">{pay.method}</td>
                      <td className="px-4 py-2.5">{pay.date}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant={pay.status === "success" ? "success" : pay.status === "failed" ? "danger" : "warning"}>
                          {pay.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notes">
          <Card>
            <CardContent className="flex flex-col gap-4 p-6">
              {extras.adminNotes.map((note, i) => (
                <div key={i} className="rounded-lg border border-admin-border p-3">
                  <p className="text-sm text-zinc-700 dark:text-zinc-200">{note.note}</p>
                  <p className="mt-1 text-xs text-zinc-400">- {note.author}, {note.date}</p>
                </div>
              ))}
              <textarea
                placeholder="Add an admin note…"
                className="min-h-20 w-full rounded-md border border-admin-border bg-admin-surface px-3 py-2 text-sm placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-admin-ring"
              />
              <Button size="sm" className="self-end" onClick={() => notify("Note added")} type="button">
                Add Note
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InfoStrip({ icon: Icon, label, value }: { icon: typeof Phone; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-admin-border bg-admin-surface p-4">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-admin-primary-light text-admin-primary">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-zinc-400">{label}</p>
        <p className="truncate text-sm font-medium text-zinc-800 dark:text-zinc-100">{value}</p>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-zinc-400">{label}</p>
      <p className="text-sm font-medium text-zinc-800 dark:text-zinc-100">{value}</p>
    </div>
  );
}
