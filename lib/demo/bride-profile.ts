import type { AuthUser } from "@/lib/stores/auth-store";

export const BRIDE_PREVIEW_ID = "bride-preview";

export interface DemoProfile {
  name: string;
  age: number;
  height: string;
  education: string;
  profession: string;
  religion: string;
  community: string;
  subCaste: string;
  rasi: string;
  nakshatra: string;
  profileId: string;
  star: string;
  location: string;
  membershipTier: "Silver" | "Gold" | "Diamond" | "Rose Gold";
  lastLogin: string;
  membershipExpiry: string;
  profileCompletion: number;
}

/** Dev/test-only demo profile shown on the dashboard for the bride/bride preview login. */
export const DEMO_BRIDE_PROFILE: DemoProfile = {
  name: "Test Profile",
  age: 26,
  height: "5' 4\"",
  education: "M.Sc Computer Science",
  profession: "Software Engineer",
  religion: "—",
  community: "—",
  subCaste: "—",
  rasi: "—",
  nakshatra: "—",
  profileId: "CM2026TEST01",
  star: "—",
  location: "Coimbatore, Tamil Nadu",
  membershipTier: "Gold",
  lastLogin: "Today, 9:14 AM",
  membershipExpiry: "12 Mar 2026",
  profileCompletion: 92,
};

export function isBridePreviewUser(user: AuthUser | null): boolean {
  return user?.id === BRIDE_PREVIEW_ID;
}
