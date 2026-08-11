"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Save, CheckCircle2 } from "lucide-react";

import type { Gender } from "@/lib/admin/dummy-data";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/admin/profiles/wizard/FormField";
import { WizardStepper, type WizardStep } from "@/components/admin/profiles/wizard/WizardStepper";
import { FileUploadField } from "@/components/admin/uploads/FileUploadField";

const STEPS: WizardStep[] = [
  { title: "Basic Information", description: "Identity & horoscope details" },
  { title: "Contact", description: "Reachability & address" },
  { title: "Education", description: "Qualification & career" },
  { title: "Family Details", description: "Parents & siblings" },
  { title: "Partner Preference", description: "What they're looking for" },
  { title: "Uploads", description: "Photos & documents" },
];

const COMMUNITIES = ["Iyer", "Iyengar", "Nadar", "Mudaliar", "Chettiar", "Gounder", "Reddy", "Naidu"];
const RELIGIONS = ["Hindu", "Christian", "Muslim", "Sikh", "Jain"];
const STATES = ["Tamil Nadu", "Karnataka", "Kerala", "Andhra Pradesh", "Telangana", "Maharashtra"];

export function ProfileWizard({ gender }: { gender: Gender }) {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  const label = gender === "bride" ? "Bride" : "Groom";
  const instanceId = React.useId();
  const numericId = (instanceId.replace(/[^0-9]/g, "") || "10000").padEnd(5, "0").slice(0, 5);
  const profileId = `${gender === "bride" ? "CMB" : "CMG"}${numericId}`;

  const isLast = step === STEPS.length - 1;

  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    // Guard against any stray/implicit form submission (e.g. an untyped
    // button, or Enter inside a text field) firing this while the user is
    // still mid-wizard — only the explicit "Submit Profile" action on the
    // last step should ever navigate away.
    if (!isLast) return;
    toast.success(`${label} profile ${profileId} created successfully`);
    router.push(gender === "bride" ? "/admin/brides" : "/admin/grooms");
  };

  const saveDraft = () => toast.success("Draft saved");

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <Card className="p-5">
        <WizardStepper steps={STEPS} current={step} onStepClick={setStep} />
      </Card>

      <Card>
        <CardContent className="p-6">
          {step === 0 && <StepBasicInfo gender={gender} profileId={profileId} />}
          {step === 1 && <StepContact />}
          {step === 2 && <StepEducation />}
          {step === 3 && <StepFamily />}
          {step === 4 && <StepPartnerPreference />}
          {step === 5 && <StepUploads />}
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
            <Button type="submit">
              <CheckCircle2 className="h-4 w-4" /> Submit Profile
            </Button>
          ) : (
            <Button type="button" onClick={next}>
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

function StepBasicInfo({ gender, profileId }: { gender: Gender; profileId: string }) {
  return (
    <Grid>
      <FormField label="Profile ID"><Input defaultValue={profileId} readOnly className="bg-admin-surface-2" /></FormField>
      <FormField label="Name" required><Input placeholder="Full name" required /></FormField>
      <FormField label="Gender" required>
        <Select defaultValue={gender}>
          <option value="bride">Female</option>
          <option value="groom">Male</option>
        </Select>
      </FormField>
      <FormField label="Date of Birth" required><Input type="date" required /></FormField>
      <FormField label="Age"><Input type="number" placeholder="Auto-calculated" /></FormField>
      <FormField label="Height" required><Input placeholder={`e.g. 5'6" (168cm)`} required /></FormField>
      <FormField label="Weight"><Input placeholder="e.g. 58 kg" /></FormField>
      <FormField label="Marital Status" required>
        <Select defaultValue="Never Married">
          <option>Never Married</option>
          <option>Divorced</option>
          <option>Widowed</option>
          <option>Awaiting Divorce</option>
        </Select>
      </FormField>
      <FormField label="Mother Tongue" required>
        <Select defaultValue="">
          <option value="" disabled>Select language</option>
          {["Tamil", "Telugu", "Kannada", "Malayalam", "Hindi"].map((l) => <option key={l}>{l}</option>)}
        </Select>
      </FormField>
      <FormField label="Community" required>
        <Select defaultValue=""><option value="" disabled>Select community</option>{COMMUNITIES.map((c) => <option key={c}>{c}</option>)}</Select>
      </FormField>
      <FormField label="Religion" required>
        <Select defaultValue=""><option value="" disabled>Select religion</option>{RELIGIONS.map((r) => <option key={r}>{r}</option>)}</Select>
      </FormField>
      <FormField label="Caste"><Input placeholder="Caste" /></FormField>
      <FormField label="Sub Caste"><Input placeholder="Sub caste" /></FormField>
      <FormField label="Gothram"><Input placeholder="Gothram" /></FormField>
      <FormField label="Rasi"><Input placeholder="Moon sign" /></FormField>
      <FormField label="Nakshatra"><Input placeholder="Star" /></FormField>
    </Grid>
  );
}

function StepContact() {
  return (
    <div className="flex flex-col gap-5">
      <Grid>
        <FormField label="Mobile Number" required><Input type="tel" placeholder="+91 90000 00000" required /></FormField>
        <FormField label="Alternate Mobile"><Input type="tel" placeholder="+91 90000 00000" /></FormField>
        <FormField label="Email" required><Input type="email" placeholder="name@example.com" required /></FormField>
      </Grid>
      <FormField label="Address"><Textarea placeholder="Door No, Street, Area" /></FormField>
      <Grid>
        <FormField label="State" required>
          <Select defaultValue=""><option value="" disabled>Select state</option>{STATES.map((s) => <option key={s}>{s}</option>)}</Select>
        </FormField>
        <FormField label="District" required><Input placeholder="District" required /></FormField>
        <FormField label="City" required><Input placeholder="City" required /></FormField>
        <FormField label="Pincode"><Input placeholder="6-digit pincode" maxLength={6} /></FormField>
      </Grid>
    </div>
  );
}

function StepEducation() {
  return (
    <Grid>
      <FormField label="Highest Qualification" required><Input placeholder="e.g. B.E CSE" required /></FormField>
      <FormField label="College"><Input placeholder="College name" /></FormField>
      <FormField label="University"><Input placeholder="University name" /></FormField>
      <FormField label="Occupation" required><Input placeholder="e.g. Software Engineer" required /></FormField>
      <FormField label="Company"><Input placeholder="Company name" /></FormField>
      <FormField label="Designation"><Input placeholder="Designation" /></FormField>
      <FormField label="Annual Income"><Input placeholder="e.g. ₹8 LPA" /></FormField>
      <FormField label="Work Location"><Input placeholder="City / Country" /></FormField>
    </Grid>
  );
}

function StepFamily() {
  return (
    <Grid>
      <FormField label="Father's Name"><Input placeholder="Father's name" /></FormField>
      <FormField label="Mother's Name"><Input placeholder="Mother's name" /></FormField>
      <FormField label="Father's Occupation"><Input placeholder="Occupation" /></FormField>
      <FormField label="Mother's Occupation"><Input placeholder="Occupation" /></FormField>
      <FormField label="No. of Brothers"><Input type="number" min={0} placeholder="0" /></FormField>
      <FormField label="No. of Sisters"><Input type="number" min={0} placeholder="0" /></FormField>
      <FormField label="Family Type">
        <Select defaultValue="Nuclear"><option>Nuclear</option><option>Joint</option></Select>
      </FormField>
      <FormField label="Family Status">
        <Select defaultValue="Middle Class"><option>Middle Class</option><option>Upper Middle Class</option><option>Rich / Affluent</option></Select>
      </FormField>
      <FormField label="Native Place"><Input placeholder="Native town/village" /></FormField>
    </Grid>
  );
}

function StepPartnerPreference() {
  return (
    <Grid>
      <FormField label="Age Range"><Input placeholder="e.g. 24 - 30" /></FormField>
      <FormField label="Height"><Input placeholder={`e.g. 5'0" - 5'8"`} /></FormField>
      <FormField label="Education"><Input placeholder="Preferred qualification" /></FormField>
      <FormField label="Occupation"><Input placeholder="Preferred occupation" /></FormField>
      <FormField label="Community">
        <Select defaultValue=""><option value="">Any Community</option>{COMMUNITIES.map((c) => <option key={c}>{c}</option>)}</Select>
      </FormField>
      <FormField label="Religion">
        <Select defaultValue=""><option value="">Any Religion</option>{RELIGIONS.map((r) => <option key={r}>{r}</option>)}</Select>
      </FormField>
      <FormField label="Marital Status">
        <Select defaultValue="Never Married"><option>Never Married</option><option>Divorced</option><option>Any</option></Select>
      </FormField>
      <FormField label="Country"><Input placeholder="Preferred country" defaultValue="India" /></FormField>
      <FormField label="State">
        <Select defaultValue=""><option value="">Any State</option>{STATES.map((s) => <option key={s}>{s}</option>)}</Select>
      </FormField>
    </Grid>
  );
}

function StepUploads() {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      <FileUploadField label="Profile Picture" required accept="image/*" />
      <FileUploadField label="Cover Photo" accept="image/*" />
      <FileUploadField label="Gallery Images" accept="image/*" multiple />
      <FileUploadField label="Bio Data PDF" accept=".pdf" />
      <FileUploadField label="Horoscope PDF" accept=".pdf,image/*" />
      <FileUploadField label="Aadhaar Front" accept="image/*,.pdf" />
      <FileUploadField label="Aadhaar Back" accept="image/*,.pdf" />
      <FileUploadField label="PAN Card" accept="image/*,.pdf" />
      <FileUploadField label="Passport" accept="image/*,.pdf" />
      <FileUploadField label="Driving License" accept="image/*,.pdf" />
      <FileUploadField label="Income Proof" accept="image/*,.pdf" />
      <FileUploadField label="Educational Certificates" accept="image/*,.pdf" multiple />
      <FileUploadField label="Community Certificate" accept="image/*,.pdf" />
      <FileUploadField label="Marriage Certificate (if applicable)" accept="image/*,.pdf" />
      <FileUploadField label="Additional Documents" accept="image/*,.pdf" multiple />
    </div>
  );
}
