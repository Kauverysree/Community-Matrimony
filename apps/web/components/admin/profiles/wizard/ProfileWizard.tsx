"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useForm, type UseFormRegister, type UseFormWatch, type UseFormSetValue } from "react-hook-form";
import { ArrowLeft, ArrowRight, Save, CheckCircle2, Loader2 } from "lucide-react";

import type { Gender } from "@/lib/admin/dummy-data";
import { createProfile, type ProfileCreatePayload } from "@/lib/api/profiles";
import { uploadMedia } from "@/lib/api/media";
import { extractApiErrorMessage } from "@/lib/api/client";
import {
  listCommunities,
  listSubCommunities,
  listRasis,
  listNakshatras,
  listQualifications,
  listOccupations,
  listStates,
  listDistricts,
  type CommunityMaster,
  type SubCommunityMaster,
  type MasterListItem,
} from "@/lib/api/community-master";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/admin/profiles/wizard/FormField";
import { WizardStepper, type WizardStep } from "@/components/admin/profiles/wizard/WizardStepper";
import { FileUploadField } from "@/components/admin/uploads/FileUploadField";
import { SelfieCapture } from "@/components/verification/SelfieCapture";

const STEPS: WizardStep[] = [
  { title: "Basic Information", description: "Identity & horoscope details" },
  { title: "Contact", description: "Reachability & address" },
  { title: "Education", description: "Qualification & career" },
  { title: "Family Details", description: "Parents & siblings" },
  { title: "Partner Preference", description: "What they're looking for" },
  { title: "Uploads", description: "Photos & documents" },
  { title: "Selfie Verification", description: "Live camera capture - required" },
];

// Partner Preference's Community/Religion fields are the person's stated
// preference for a spouse, not a row they're being assigned to - "any of
// these, or something else entirely" is a normal answer there, so Community
// stays a plain fixed list (not DB master data), unlike Caste/Sub Caste/
// Rasi/Nakshatra/District/Qualification/Occupation/State below, which come
// from the same master_list_items / communities tables the Community Admin
// creation form already uses (see lib/api/community-master.ts).
const COMMUNITIES = ["Iyer", "Iyengar", "Nadar", "Mudaliar", "Chettiar", "Gounder", "Reddy", "Naidu"];
const RELIGIONS = ["Hindu", "Christian", "Muslim", "Sikh", "Jain"];

// Fields the Contact step collects (state/district/city) are the profile's
// own address, distinct from the community/district/place *scope* the
// backend stamps automatically from the creating admin's own assignment
// (see ProfileService.create) - this form never sends community/district/
// place itself, so a scoped admin can't spoof another community's scope by
// filling in a different value here.
type FormValues = Omit<ProfileCreatePayload, "profile_type"> & {
  district_address: string;
  city_address: string;
};

type WizardUploads = { picture: File[]; photos: File[]; horoscope: File[] };

export function ProfileWizard({ gender }: { gender: Gender }) {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  // Picked on the Uploads step, sent to S3 right after the profile exists
  // (uploads need the new profile's id) - see uploadWizardMedia below.
  const [uploads, setUploads] = React.useState<WizardUploads>({ picture: [], photos: [], horoscope: [] });
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const label = gender === "bride" ? "Bride" : "Groom";
  const profileType = gender === "bride" ? "bride" : "groom";

  const isLast = step === STEPS.length - 1;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { isSubmitting },
  } = useForm<FormValues>();

  const selfieBase64 = watch("selfie_base64");

  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  const onSubmit = async (values: FormValues) => {
    if (!isLast) return;
    setSubmitError(null);
    const { district_address, city_address, address, ...rest } = values;
    // The backend's Profile.address is a single free-text line; there's no
    // separate residential-district/city column (community/district/place
    // on Profile are the admin-scope triple, stamped server-side - see
    // ProfileService.create - not the person's own address). Fold the
    // wizard's District/City fields into the address line so they're
    // persisted rather than silently discarded.
    const combinedAddress = [address, city_address, district_address].filter(Boolean).join(", ") || undefined;
    try {
      const created = await createProfile({
        ...rest,
        address: combinedAddress,
        profile_type: profileType,
        brothers_count: rest.brothers_count ? Number(rest.brothers_count) : undefined,
        sisters_count: rest.sisters_count ? Number(rest.sisters_count) : undefined,
      });
      toast.success(`${label} profile ${created.profile_code} created successfully`);
      await uploadWizardMedia(created.id, uploads);
      router.push(gender === "bride" ? "/admin/brides" : "/admin/grooms");
    } catch (error) {
      setSubmitError(extractApiErrorMessage(error, `Could not create the ${label.toLowerCase()} profile`));
    }
  };

  const saveDraft = () => toast.info("Draft saving isn't available yet - submit the profile to persist it.");

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      <Card className="p-5">
        <WizardStepper steps={STEPS} current={step} onStepClick={setStep} />
      </Card>

      {submitError && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {submitError}
        </div>
      )}

      <Card>
        <CardContent className="p-6">
          {step === 0 && <StepBasicInfo register={register} watch={watch} setValue={setValue} />}
          {step === 1 && <StepContact register={register} watch={watch} setValue={setValue} />}
          {step === 2 && <StepEducation register={register} />}
          {step === 3 && <StepFamily register={register} />}
          {step === 4 && <StepPartnerPreference register={register} />}
          {step === 5 && <StepUploads uploads={uploads} onChange={setUploads} />}
          {step === 6 && <StepSelfie watch={watch} setValue={setValue} />}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={back} disabled={step === 0}>
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={saveDraft}>
            <Save className="h-4 w-4" /> Save Draft
          </Button>
          {isLast ? (
            <Button key="submit-btn" type="submit" disabled={isSubmitting || !selfieBase64} title={!selfieBase64 ? "Capture a selfie on the Selfie Verification step first" : undefined}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {isSubmitting ? "Submitting…" : "Submit Profile"}
            </Button>
          ) : (
            <Button key="next-btn" type="button" onClick={next}>
              Next <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

type StepProps = { register: UseFormRegister<FormValues> };
type CascadingStepProps = StepProps & { watch: UseFormWatch<FormValues>; setValue: UseFormSetValue<FormValues> };

function StepBasicInfo({ register, watch, setValue }: CascadingStepProps) {
  const religion = watch("religion");
  const caste = watch("caste");

  const [communities, setCommunities] = React.useState<CommunityMaster[]>([]);
  const [subCommunities, setSubCommunities] = React.useState<SubCommunityMaster[]>([]);
  const [rasis, setRasis] = React.useState<MasterListItem[]>([]);
  const [nakshatras, setNakshatras] = React.useState<MasterListItem[]>([]);

  React.useEffect(() => {
    listCommunities().then(setCommunities).catch(() => setCommunities([]));
    listRasis().then(setRasis).catch(() => setRasis([]));
    listNakshatras().then(setNakshatras).catch(() => setNakshatras([]));
  }, []);

  const communitiesForReligion = React.useMemo(
    () => communities.filter((c) => c.religion === religion),
    [communities, religion],
  );
  const selectedCommunity = React.useMemo(
    () => communitiesForReligion.find((c) => c.name === caste),
    [communitiesForReligion, caste],
  );

  // Caste (Community) is scoped to the selected Religion, and Sub Caste
  // (Sub Community) is scoped to the selected Caste - the same cascading
  // dropdown pattern already used on the Community Admin creation form (see
  // CreateAdminForm in app/admin/community-admins/page.tsx), reusing the
  // same `communities`/`sub_communities` master-data tables.
  React.useEffect(() => {
    if (!selectedCommunity) {
      setSubCommunities([]);
      return;
    }
    let cancelled = false;
    listSubCommunities(selectedCommunity.id)
      .then((rows) => { if (!cancelled) setSubCommunities(rows); })
      .catch(() => { if (!cancelled) setSubCommunities([]); });
    return () => { cancelled = true; };
  }, [selectedCommunity]);

  return (
    <Grid>
      <FormField label="Name" required><Input placeholder="Full name" required {...register("name", { required: true })} /></FormField>
      <FormField label="Date of Birth" required><Input type="date" required {...register("date_of_birth", { required: true })} /></FormField>
      <FormField label="Height" required><Input placeholder={`e.g. 5'6" (168cm)`} required {...register("height", { required: true })} /></FormField>
      <FormField label="Weight"><Input placeholder="e.g. 58 kg" {...register("weight")} /></FormField>
      <FormField label="Marital Status" required>
        <Select defaultValue="Never Married" {...register("marital_status", { required: true })}>
          <option>Never Married</option>
          <option>Divorced</option>
          <option>Widowed</option>
          <option>Awaiting Divorce</option>
        </Select>
      </FormField>
      <FormField label="Mother Tongue" required>
        <Select defaultValue="" {...register("mother_tongue", { required: true })}>
          <option value="" disabled>Select language</option>
          {["Tamil", "Telugu", "Kannada", "Malayalam", "Hindi"].map((l) => <option key={l}>{l}</option>)}
        </Select>
      </FormField>
      <FormField label="Religion" required>
        <Select
          defaultValue=""
          {...register("religion", {
            required: true,
            onChange: () => { setValue("caste", ""); setValue("sub_caste", ""); },
          })}
        >
          <option value="" disabled>Select religion</option>{RELIGIONS.map((r) => <option key={r}>{r}</option>)}
        </Select>
      </FormField>
      <FormField label="Caste">
        <Select
          defaultValue=""
          disabled={!religion}
          {...register("caste", { onChange: () => setValue("sub_caste", "") })}
        >
          <option value="">{religion ? "Select caste" : "Select religion first"}</option>
          {communitiesForReligion.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
        </Select>
      </FormField>
      <FormField label="Sub Caste">
        <Select defaultValue="" disabled={!selectedCommunity} {...register("sub_caste")}>
          <option value="">{selectedCommunity ? "Select sub caste" : "Select caste first"}</option>
          {subCommunities.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
        </Select>
      </FormField>
      <FormField label="Gothram"><Input placeholder="Gothram" {...register("gothram")} /></FormField>
      <FormField label="Rasi">
        <Select defaultValue="" {...register("rasi")}>
          <option value="">Select rasi</option>{rasis.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
        </Select>
      </FormField>
      <FormField label="Nakshatra">
        <Select defaultValue="" {...register("nakshatra")}>
          <option value="">Select nakshatra</option>{nakshatras.map((n) => <option key={n.id} value={n.name}>{n.name}</option>)}
        </Select>
      </FormField>
    </Grid>
  );
}

function StepContact({ register, watch, setValue }: CascadingStepProps) {
  const state = watch("state");
  const [states, setStates] = React.useState<MasterListItem[]>([]);
  const [districts, setDistricts] = React.useState<MasterListItem[]>([]);

  React.useEffect(() => {
    listStates().then(setStates).catch(() => setStates([]));
  }, []);

  React.useEffect(() => {
    if (!state) {
      setDistricts([]);
      return;
    }
    let cancelled = false;
    listDistricts(state)
      .then((rows) => { if (!cancelled) setDistricts(rows); })
      .catch(() => { if (!cancelled) setDistricts([]); });
    return () => { cancelled = true; };
  }, [state]);

  return (
    <div className="flex flex-col gap-5">
      <Grid>
        <FormField label="Mobile Number" required><Input type="tel" placeholder="+91 90000 00000" required {...register("mobile_number", { required: true })} /></FormField>
        <FormField label="Alternate Mobile"><Input type="tel" placeholder="+91 90000 00000" {...register("alternate_mobile")} /></FormField>
        <FormField label="Email" required><Input type="email" placeholder="name@example.com" required {...register("email", { required: true })} /></FormField>
      </Grid>
      <Grid>
        <FormField label="Password" required>
          <Input type="password" placeholder="Set a login password" required minLength={8} {...register("password", { required: true, minLength: 8 })} />
        </FormField>
      </Grid>
      <FormField label="Address"><Textarea placeholder="Door No, Street, Area" {...register("address")} /></FormField>
      <Grid>
        <FormField label="State" required>
          <Select
            defaultValue=""
            {...register("state", { required: true, onChange: () => setValue("district_address", "") })}
          >
            <option value="" disabled>Select state</option>{states.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
          </Select>
        </FormField>
        <FormField label="District" required>
          <Select defaultValue="" disabled={!state} required {...register("district_address", { required: true })}>
            <option value="">{state ? "Select district" : "Select state first"}</option>
            {districts.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
          </Select>
        </FormField>
        <FormField label="City" required><Input placeholder="City" required {...register("city_address", { required: true })} /></FormField>
        <FormField label="Pincode"><Input placeholder="6-digit pincode" maxLength={6} {...register("pincode")} /></FormField>
      </Grid>
    </div>
  );
}

function StepEducation({ register }: StepProps) {
  const [qualifications, setQualifications] = React.useState<MasterListItem[]>([]);
  const [occupations, setOccupations] = React.useState<MasterListItem[]>([]);

  React.useEffect(() => {
    listQualifications().then(setQualifications).catch(() => setQualifications([]));
    listOccupations().then(setOccupations).catch(() => setOccupations([]));
  }, []);

  return (
    <Grid>
      <FormField label="Highest Qualification" required>
        <Select defaultValue="" required {...register("highest_qualification", { required: true })}>
          <option value="" disabled>Select qualification</option>
          {qualifications.map((q) => <option key={q.id} value={q.name}>{q.name}</option>)}
        </Select>
      </FormField>
      <FormField label="College"><Input placeholder="College name" {...register("college")} /></FormField>
      <FormField label="University"><Input placeholder="University name" {...register("university")} /></FormField>
      <FormField label="Occupation" required>
        <Select defaultValue="" required {...register("occupation", { required: true })}>
          <option value="" disabled>Select occupation</option>
          {occupations.map((o) => <option key={o.id} value={o.name}>{o.name}</option>)}
        </Select>
      </FormField>
      <FormField label="Company"><Input placeholder="Company name" {...register("company")} /></FormField>
      <FormField label="Designation"><Input placeholder="Designation" {...register("designation")} /></FormField>
      <FormField label="Annual Income"><Input placeholder="e.g. ₹8 LPA" {...register("annual_income")} /></FormField>
      <FormField label="Work Location"><Input placeholder="City / Country" {...register("work_location")} /></FormField>
    </Grid>
  );
}

function StepFamily({ register }: StepProps) {
  return (
    <Grid>
      <FormField label="Father's Name"><Input placeholder="Father's name" {...register("father_name")} /></FormField>
      <FormField label="Mother's Name"><Input placeholder="Mother's name" {...register("mother_name")} /></FormField>
      <FormField label="Father's Occupation"><Input placeholder="Occupation" {...register("father_occupation")} /></FormField>
      <FormField label="Mother's Occupation"><Input placeholder="Occupation" {...register("mother_occupation")} /></FormField>
      <FormField label="No. of Brothers"><Input type="number" min={0} placeholder="0" {...register("brothers_count")} /></FormField>
      <FormField label="No. of Sisters"><Input type="number" min={0} placeholder="0" {...register("sisters_count")} /></FormField>
      <FormField label="Family Type">
        <Select defaultValue="Nuclear" {...register("family_type")}><option>Nuclear</option><option>Joint</option></Select>
      </FormField>
      <FormField label="Family Status">
        <Select defaultValue="Middle Class" {...register("family_status")}><option>Middle Class</option><option>Upper Middle Class</option><option>Rich / Affluent</option></Select>
      </FormField>
      <FormField label="Native Place"><Input placeholder="Native town/village" {...register("native_place")} /></FormField>
    </Grid>
  );
}

function StepPartnerPreference({ register }: StepProps) {
  const [states, setStates] = React.useState<MasterListItem[]>([]);

  React.useEffect(() => {
    listStates().then(setStates).catch(() => setStates([]));
  }, []);

  return (
    <Grid>
      <FormField label="Age Range"><Input placeholder="e.g. 24 - 30" {...register("partner_age_range")} /></FormField>
      <FormField label="Height"><Input placeholder={`e.g. 5'0" - 5'8"`} {...register("partner_height")} /></FormField>
      <FormField label="Education"><Input placeholder="Preferred qualification" {...register("partner_education")} /></FormField>
      <FormField label="Occupation"><Input placeholder="Preferred occupation" {...register("partner_occupation")} /></FormField>
      <FormField label="Community">
        <Select defaultValue="" {...register("partner_community")}>
          <option value="">Any Community</option>{COMMUNITIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
      </FormField>
      <FormField label="Religion">
        <Select defaultValue="" {...register("partner_religion")}>
          <option value="">Any Religion</option>{RELIGIONS.map((r) => <option key={r}>{r}</option>)}
        </Select>
      </FormField>
      <FormField label="Marital Status">
        <Select defaultValue="Never Married" {...register("partner_marital_status")}>
          <option>Never Married</option><option>Divorced</option><option>Any</option>
        </Select>
      </FormField>
      <FormField label="Country"><Input placeholder="Preferred country" defaultValue="India" {...register("partner_country")} /></FormField>
      <FormField label="State">
        <Select defaultValue="" {...register("partner_state")}>
          <option value="">Any State</option>{states.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
        </Select>
      </FormField>
    </Grid>
  );
}

function StepSelfie({
  watch,
  setValue,
}: {
  watch: UseFormWatch<FormValues>;
  setValue: UseFormSetValue<FormValues>;
}) {
  const selfieBase64 = watch("selfie_base64");
  return (
    <div className="flex flex-col items-center gap-4">
      <p className="max-w-md text-center text-xs text-zinc-500">
        Capture a live selfie using the camera below - this cannot be a gallery upload. It&apos;s required before the
        profile can be submitted for approval, and an admin reviews it afterwards.
      </p>
      <SelfieCapture value={selfieBase64 ?? null} onCapture={(dataUrl) => setValue("selfie_base64", dataUrl ?? "")} />
    </div>
  );
}

/**
 * Uploads the files picked on the Uploads step once the profile exists.
 * Photos an admin uploads are approved immediately (the admin is the
 * reviewer); the first one becomes the primary / profile picture.
 * Best-effort: a failed file is reported but never undoes the profile.
 */
async function uploadWizardMedia(profileId: string, uploads: WizardUploads) {
  const queue: { file: File; purpose: "gallery_photo" | "horoscope"; label: string }[] = [
    ...uploads.picture.map((file) => ({ file, purpose: "gallery_photo" as const, label: "Profile picture" })),
    ...uploads.photos.map((file) => ({ file, purpose: "gallery_photo" as const, label: file.name })),
    ...uploads.horoscope.slice(0, 1).map((file) => ({ file, purpose: "horoscope" as const, label: "Horoscope" })),
  ];
  if (queue.length === 0) return;
  const toastId = toast.loading(`Uploading ${queue.length} file${queue.length === 1 ? "" : "s"} in HD…`);
  let failed = 0;
  for (const [index, item] of queue.entries()) {
    try {
      await uploadMedia(item.file, item.purpose, {
        profileId,
        onProgress: (p) =>
          toast.loading(`Uploading ${index + 1} of ${queue.length} - ${item.label} (${p.percent}%)`, { id: toastId }),
      });
    } catch (error) {
      failed += 1;
      toast.error(`${item.label}: ${error instanceof Error ? error.message : "upload failed"}`);
    }
  }
  if (failed === 0) toast.success("All photos and documents uploaded", { id: toastId });
  else toast.warning(`${queue.length - failed} of ${queue.length} files uploaded`, { id: toastId });
}

function StepUploads({ uploads, onChange }: { uploads: WizardUploads; onChange: (u: WizardUploads) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-lg border border-admin-border bg-admin-surface-2 px-3 py-2 text-xs text-zinc-600 dark:text-zinc-300">
        Files are optimised to HD and uploaded to secure private storage as soon as the profile is created. Photos you
        upload here are approved automatically; the first one becomes the profile picture.
      </p>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <FileUploadField
          label="Profile Picture"
          accept="image/jpeg,image/png,image/webp,image/heic"
          hint="JPEG, PNG, WEBP or HEIC"
          initialFiles={uploads.picture}
          onFilesChange={(picture) => onChange({ ...uploads, picture })}
        />
        <FileUploadField
          label="More Photos"
          multiple
          accept="image/jpeg,image/png,image/webp,image/heic"
          hint="Up to 7 more photos"
          initialFiles={uploads.photos}
          onFilesChange={(photos) => onChange({ ...uploads, photos: photos.slice(0, 7) })}
        />
        <FileUploadField
          label="Horoscope"
          accept=".pdf,image/jpeg,image/png,image/webp"
          hint="PDF or image, up to 8MB"
          initialFiles={uploads.horoscope}
          onFilesChange={(horoscope) => onChange({ ...uploads, horoscope })}
        />
      </div>
    </div>
  );
}
