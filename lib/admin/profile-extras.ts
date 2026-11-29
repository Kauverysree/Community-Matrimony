import type { Profile } from "@/lib/admin/dummy-data";

export interface DocumentItem {
  name: string;
  status: "approved" | "pending" | "rejected";
  uploadedOn: string;
}

export interface VerificationItem {
  label: string;
  description: string;
  status: "approved" | "pending" | "rejected";
}

export interface TimelineEvent {
  label: string;
  date: string;
  actor: string;
}

export interface PaymentRecord {
  id: string;
  plan: string;
  amount: string;
  method: string;
  date: string;
  status: "success" | "failed" | "pending";
}

export interface ProfileExtras {
  father: string;
  mother: string;
  fatherOccupation: string;
  motherOccupation: string;
  siblings: string;
  familyType: string;
  familyStatus: string;
  nativePlace: string;
  partnerPreference: {
    ageRange: string;
    height: string;
    education: string;
    occupation: string;
    community: string;
    religion: string;
    maritalStatus: string;
    country: string;
  };
  documents: DocumentItem[];
  verifications: VerificationItem[];
  gallery: string[];
  timeline: TimelineEvent[];
  payments: PaymentRecord[];
  adminNotes: { author: string; note: string; date: string }[];
}

export function buildProfileExtras(profile: Profile): ProfileExtras {
  const seed = profile.id.charCodeAt(profile.id.length - 1) + profile.age;

  return {
    father: `Mr. ${profile.name.split(" ")[1] ?? "Kumar"} Senior`,
    mother: `Mrs. ${profile.name.split(" ")[0]} Devi`,
    fatherOccupation: "Retired Government Officer",
    motherOccupation: "Homemaker",
    siblings: seed % 3 === 0 ? "1 Brother, 1 Sister" : seed % 2 === 0 ? "2 Brothers" : "1 Sister",
    familyType: seed % 2 === 0 ? "Nuclear" : "Joint",
    familyStatus: seed % 3 === 0 ? "Upper Middle Class" : "Middle Class",
    nativePlace: profile.city,
    partnerPreference: {
      ageRange: `${Math.max(21, profile.age - 3)} - ${profile.age + 5}`,
      height: `5'0" - 5'9"`,
      education: "Graduate or above",
      occupation: "Any professional",
      community: profile.community,
      religion: profile.religion,
      maritalStatus: "Never Married",
      country: "India",
    },
    documents: [
      { name: "Aadhaar Card", status: profile.aadhaarPending ? "pending" : "approved", uploadedOn: "2026-05-12" },
      { name: "PAN Card", status: profile.panPending ? "pending" : "approved", uploadedOn: "2026-05-12" },
      { name: "Educational Certificate", status: "approved", uploadedOn: "2026-05-10" },
      { name: "Horoscope", status: profile.horoscopeUploaded ? "approved" : "pending", uploadedOn: "2026-05-08" },
      { name: "Income Proof", status: seed % 4 === 0 ? "rejected" : "approved", uploadedOn: "2026-05-14" },
    ],
    verifications: [
      {
        label: "Selfie Verification",
        description: "Live selfie captured via the inbuilt camera (selfie cam only, no gallery upload).",
        // Real API-backed profiles carry selfieVerified/selfiePhoto (see
        // toUiProfile in lib/api/profiles.ts) - use that instead of the
        // pseudo-random placeholder once it's present.
        status:
          profile.selfieVerified !== undefined
            ? profile.selfieVerified
              ? "approved"
              : "pending"
            : profile.verification === "verified" ? "approved" : seed % 3 === 0 ? "rejected" : "pending",
      },
      {
        label: "Document Verification",
        description: "Government ID and address proof cross-checked against profile details.",
        status: profile.aadhaarPending || profile.panPending ? "pending" : "approved",
      },
      {
        label: "Individual Account Verification",
        description: "Confirms the profile is created and used by the individual it represents.",
        status: seed % 5 === 0 ? "pending" : "approved",
      },
    ],
    gallery: Array.from({ length: 5 }, (_, i) => `https://i.pravatar.cc/400?img=${((seed + i) % 70) + 1}`),
    timeline: [
      { label: "Profile created", date: profile.registeredOn.slice(0, 10), actor: "Self-registration" },
      { label: "Documents submitted", date: "2026-05-12", actor: profile.name },
      { label: "Verification review started", date: "2026-05-14", actor: "Admin Rekha" },
      { label: `Subscription upgraded to ${profile.subscription}`, date: "2026-06-01", actor: "System" },
      { label: "Profile last updated", date: "2026-07-20", actor: profile.name },
    ],
    payments: [
      { id: `PAY-${seed}01`, plan: profile.subscription, amount: "₹4,999", method: "UPI", date: "2026-06-01", status: "success" },
      { id: `PAY-${seed}00`, plan: "Silver", amount: "₹1,499", method: "Card", date: "2026-02-14", status: "success" },
    ],
    adminNotes: [
      { author: "Admin Rekha", note: "Called to confirm employment details, verified successfully.", date: "2026-05-15" },
      { author: "Support Team", note: "Requested higher resolution photo for profile picture.", date: "2026-04-02" },
    ],
  };
}
