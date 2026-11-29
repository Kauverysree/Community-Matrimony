import type { ApiProfile } from "@/lib/api/profiles";

/**
 * The editable sections of a member's own profile and the fields in each.
 * Used by the Profile page cards, the edit dialog and the completeness
 * checklist, so all three always agree on what a section contains.
 *
 * The section keys match auth-service COMPLETION_SECTIONS
 * (services/auth-service/app/schemas/profile.py), which is what decides
 * whether a section is ticked as complete.
 */
export type ProfileSectionKey = "personal" | "contact" | "education" | "family" | "partner" | "about";

export type FieldDef = {
  key: keyof ApiProfile;
  label: string;
  type?: "text" | "date" | "number" | "select" | "textarea";
  options?: string[];
};

export interface ProfileSectionDef {
  key: ProfileSectionKey;
  title: string;
  /** Single-column form for long-text sections. */
  wide?: boolean;
  fields: FieldDef[];
}

export const PROFILE_SECTIONS: ProfileSectionDef[] = [
  {
    key: "personal",
    title: "Personal Details",
    fields: [
      { key: "date_of_birth", label: "Date of Birth", type: "date" },
      { key: "height", label: "Height" },
      { key: "weight", label: "Weight" },
      { key: "marital_status", label: "Marital Status", type: "select", options: ["Never Married", "Divorced", "Widowed", "Awaiting Divorce"] },
      { key: "mother_tongue", label: "Mother Tongue" },
      { key: "religion", label: "Religion" },
      { key: "caste", label: "Caste" },
      { key: "sub_caste", label: "Sub Caste" },
      { key: "gothram", label: "Gothram" },
      { key: "rasi", label: "Rasi" },
      { key: "nakshatra", label: "Nakshatra" },
      { key: "birth_time", label: "Time of Birth" },
      { key: "birth_place", label: "Place of Birth" },
      { key: "lagnam", label: "Lagnam" },
    ],
  },
  {
    key: "contact",
    title: "Contact Information",
    fields: [
      { key: "mobile_number", label: "Mobile Number" },
      { key: "alternate_mobile", label: "Alternate Mobile" },
      { key: "email", label: "Email" },
      { key: "address", label: "Address", type: "textarea" },
      { key: "state", label: "State" },
      { key: "pincode", label: "Pincode" },
    ],
  },
  {
    key: "education",
    title: "Education & Career",
    fields: [
      { key: "highest_qualification", label: "Highest Qualification" },
      { key: "college", label: "College" },
      { key: "university", label: "University" },
      { key: "occupation", label: "Occupation" },
      { key: "company", label: "Company" },
      { key: "designation", label: "Designation" },
      { key: "annual_income", label: "Annual Income" },
      { key: "work_location", label: "Work Location" },
    ],
  },
  {
    key: "family",
    title: "Family Details",
    fields: [
      { key: "father_name", label: "Father's Name" },
      { key: "mother_name", label: "Mother's Name" },
      { key: "father_occupation", label: "Father's Occupation" },
      { key: "mother_occupation", label: "Mother's Occupation" },
      { key: "brothers_count", label: "No. of Brothers", type: "number" },
      { key: "sisters_count", label: "No. of Sisters", type: "number" },
      { key: "family_type", label: "Family Type", type: "select", options: ["Nuclear", "Joint"] },
      { key: "family_status", label: "Family Status", type: "select", options: ["Middle Class", "Upper Middle Class", "Rich / Affluent"] },
      { key: "native_place", label: "Native Place" },
    ],
  },
  {
    key: "partner",
    title: "Partner Preference",
    fields: [
      { key: "partner_age_range", label: "Age Range" },
      { key: "partner_height", label: "Height" },
      { key: "partner_education", label: "Education" },
      { key: "partner_occupation", label: "Occupation" },
      { key: "partner_community", label: "Community" },
      { key: "partner_religion", label: "Religion" },
      { key: "partner_marital_status", label: "Marital Status" },
      { key: "partner_country", label: "Country" },
      { key: "partner_state", label: "State" },
    ],
  },
  {
    key: "about",
    title: "About Me",
    wide: true,
    fields: [
      { key: "about_me", label: "About Me", type: "textarea" },
      { key: "hobbies", label: "Hobbies & Interests (comma separated)" },
    ],
  },
];

export function sectionDef(key: ProfileSectionKey): ProfileSectionDef {
  return PROFILE_SECTIONS.find((s) => s.key === key) ?? PROFILE_SECTIONS[0];
}

/** A profile value as display text, or null when the member has not filled it. */
export function textOf(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text === "" ? null : text;
}

/** First non-empty value joined with a separator, or null when all are empty. */
export function joinText(values: unknown[], separator = ", "): string | null {
  const parts = values.map(textOf).filter((v): v is string => v !== null);
  return parts.length ? parts.join(separator) : null;
}

/** "Bharatanatyam, Reading , " -> ["Bharatanatyam", "Reading"]. */
export function splitList(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split(/[,\n;]/)
    .map((v) => v.trim())
    .filter(Boolean);
}
