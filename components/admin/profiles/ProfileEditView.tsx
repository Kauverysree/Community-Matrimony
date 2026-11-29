"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { Save, X, Loader2 } from "lucide-react";

import type { ApiProfile } from "@/lib/api/profiles";
import { updateProfile } from "@/lib/api/profiles";
import { extractApiErrorMessage } from "@/lib/api/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { FormField } from "@/components/admin/profiles/wizard/FormField";
import { FileUploadField } from "@/components/admin/uploads/FileUploadField";

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

type EditFormValues = Pick<
  ApiProfile,
  | "name" | "date_of_birth" | "height" | "marital_status" | "mother_tongue" | "religion" | "caste" | "sub_caste"
  | "mobile_number" | "email" | "state" | "highest_qualification" | "occupation" | "company" | "annual_income"
  | "father_name" | "mother_name" | "father_occupation" | "mother_occupation" | "family_type" | "family_status" | "native_place"
  | "partner_age_range" | "partner_height" | "partner_education" | "partner_occupation" | "partner_community"
  | "partner_religion" | "partner_marital_status" | "partner_country"
> & { address: string };

export function ProfileEditView({ profile }: { profile: ApiProfile }) {
  const router = useRouter();
  const basePath = profile.profile_type === "bride" ? "/admin/brides" : "/admin/grooms";
  const label = profile.profile_type === "bride" ? "Bride Management" : "Groom Management";
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const { register, handleSubmit, formState: { isSubmitting } } = useForm<EditFormValues>({
    defaultValues: {
      name: profile.name,
      date_of_birth: profile.date_of_birth,
      height: profile.height,
      marital_status: profile.marital_status,
      mother_tongue: profile.mother_tongue,
      religion: profile.religion,
      caste: profile.caste,
      sub_caste: profile.sub_caste,
      mobile_number: profile.mobile_number,
      email: profile.email,
      address: profile.address ?? "",
      state: profile.state,
      highest_qualification: profile.highest_qualification,
      occupation: profile.occupation,
      company: profile.company,
      annual_income: profile.annual_income,
      father_name: profile.father_name,
      mother_name: profile.mother_name,
      father_occupation: profile.father_occupation,
      mother_occupation: profile.mother_occupation,
      family_type: profile.family_type,
      family_status: profile.family_status,
      native_place: profile.native_place,
      partner_age_range: profile.partner_age_range,
      partner_height: profile.partner_height,
      partner_education: profile.partner_education,
      partner_occupation: profile.partner_occupation,
      partner_community: profile.partner_community,
      partner_religion: profile.partner_religion,
      partner_marital_status: profile.partner_marital_status,
      partner_country: profile.partner_country,
    },
  });

  const onSubmit = async (values: EditFormValues) => {
    setSubmitError(null);
    try {
      await updateProfile(profile.id, values);
      toast.success("Profile updated successfully");
      router.push(`${basePath}/${profile.id}`);
    } catch (error) {
      setSubmitError(extractApiErrorMessage(error, "Could not update profile"));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label, href: basePath }, { label: profile.name, href: `${basePath}/${profile.id}` }, { label: "Edit" }]} />

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Edit Profile</h1>
        <p className="text-muted">{profile.name} · {profile.profile_code}</p>
      </div>

      {submitError && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {submitError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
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
              <FormField label="Name" required><Input required {...register("name", { required: true })} /></FormField>
              <FormField label="Date of Birth"><Input type="date" {...register("date_of_birth")} /></FormField>
              <FormField label="Height"><Input {...register("height")} /></FormField>
              <FormField label="Marital Status">
                <Select {...register("marital_status")}>
                  <option>Never Married</option><option>Divorced</option><option>Widowed</option><option>Awaiting Divorce</option>
                </Select>
              </FormField>
              <FormField label="Mother Tongue"><Input {...register("mother_tongue")} /></FormField>
              <FormField label="Religion"><Input {...register("religion")} /></FormField>
              <FormField label="Caste"><Input {...register("caste")} /></FormField>
              <FormField label="Sub Caste"><Input {...register("sub_caste")} /></FormField>
            </Grid></CardContent></Card>
          </TabsContent>

          <TabsContent value="contact">
            <Card><CardContent className="flex flex-col gap-5 p-6">
              <Grid>
                <FormField label="Mobile"><Input {...register("mobile_number")} /></FormField>
                <FormField label="Email"><Input type="email" {...register("email")} /></FormField>
                <FormField label="State"><Input {...register("state")} /></FormField>
              </Grid>
              <FormField label="Address"><Textarea placeholder="Door No, Street, Area" {...register("address")} /></FormField>
              <p className="text-xs text-zinc-400">
                Community/district/place (the assigned scope) aren&apos;t editable here - they&apos;re fixed at
                creation to the admin&apos;s own assignment.
              </p>
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="education">
            <Card><CardContent className="p-6"><Grid>
              <FormField label="Qualification"><Input {...register("highest_qualification")} /></FormField>
              <FormField label="Occupation"><Input {...register("occupation")} /></FormField>
              <FormField label="Company"><Input {...register("company")} /></FormField>
              <FormField label="Annual Income"><Input {...register("annual_income")} /></FormField>
            </Grid></CardContent></Card>
          </TabsContent>

          <TabsContent value="family">
            <Card><CardContent className="p-6"><Grid>
              <FormField label="Father's Name"><Input {...register("father_name")} /></FormField>
              <FormField label="Mother's Name"><Input {...register("mother_name")} /></FormField>
              <FormField label="Father's Occupation"><Input {...register("father_occupation")} /></FormField>
              <FormField label="Mother's Occupation"><Input {...register("mother_occupation")} /></FormField>
              <FormField label="Family Type"><Input {...register("family_type")} /></FormField>
              <FormField label="Family Status"><Input {...register("family_status")} /></FormField>
              <FormField label="Native Place"><Input {...register("native_place")} /></FormField>
            </Grid></CardContent></Card>
          </TabsContent>

          <TabsContent value="preference">
            <Card><CardContent className="p-6"><Grid>
              <FormField label="Age Range"><Input {...register("partner_age_range")} /></FormField>
              <FormField label="Height"><Input {...register("partner_height")} /></FormField>
              <FormField label="Education"><Input {...register("partner_education")} /></FormField>
              <FormField label="Occupation"><Input {...register("partner_occupation")} /></FormField>
              <FormField label="Community"><Input {...register("partner_community")} /></FormField>
              <FormField label="Religion"><Input {...register("partner_religion")} /></FormField>
              <FormField label="Marital Status"><Input {...register("partner_marital_status")} /></FormField>
              <FormField label="Country"><Input {...register("partner_country")} /></FormField>
            </Grid></CardContent></Card>
          </TabsContent>

          <TabsContent value="uploads">
            <Card><CardContent className="flex flex-col gap-4 p-6">
              <p className="rounded-lg border border-pink-200 bg-pink-50 px-3 py-2 text-xs text-pink-800">
                File storage isn&apos;t wired up on the backend yet - uploads below preview locally but aren&apos;t saved.
              </p>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <FileUploadField label="Profile Picture" accept="image/*" />
                <FileUploadField label="Horoscope" accept="image/*,.pdf" />
              </div>
            </CardContent></Card>
          </TabsContent>
        </Tabs>

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.push(`${basePath}/${profile.id}`)}>
            <X className="h-4 w-4" /> Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isSubmitting ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}
