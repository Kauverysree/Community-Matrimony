import type { Metadata } from "next";

import { LandingLogin } from "@/components/auth/LandingLogin";

export const metadata: Metadata = {
  title: "Sign In · Community Matrimony",
};

// The landing page is the sign-in screen. The previous marketing hero
// (HeroRegisterCard, TrustStats, CompatibilityCheckButton) still exists under
// components/home for reuse; registration lives at /register.
export default function Home() {
  return <LandingLogin />;
}
