"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAuthStore } from "@/lib/stores/auth-store";
import { HeartLoader } from "@/components/shared/HeartLoader";
import { DEMO_LOGIN_ENABLED } from "@/lib/config/demo-mode";

// Restored to the real admin/auth check by default. Tied to the same
// DEMO_LOGIN_ENABLED flag used to gate the demo login shortcuts (see
// lib/config/demo-mode.ts) so a deliberately-configured demo/preview
// environment can still opt into viewing the admin panel UI with no login
// step. Defaults to false (real gating) whenever the flag is unset.
const BYPASS_FOR_PREVIEW = DEMO_LOGIN_ENABLED;

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const refreshToken = useAuthStore((state) => state.refreshToken);

  // super_admin is a distinct role from "admin" (see DEFAULT_ROLES in
  // app/db/seed.py) but is a strict superset of it, so an account holding
  // only super_admin must still pass this gate rather than being bounced to
  // /dashboard.
  const isAdmin = user?.roles.some((role) => role === "admin" || role === "super_admin") ?? false;

  useEffect(() => {
    if (BYPASS_FOR_PREVIEW) return;

    if (!user && !refreshToken) {
      router.replace("/");
      return;
    }
    // Authenticated but lacks the admin role: the actual admin API calls are
    // already server-side gated (require_permission("rbac:manage")) - this
    // is just the client-side UX so a non-admin doesn't even see the form.
    if (user && !isAdmin) {
      router.replace("/dashboard");
    }
  }, [user, refreshToken, isAdmin, router]);

  if (!BYPASS_FOR_PREVIEW && (!user || !isAdmin)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-wed-blush">
        <HeartLoader fullScreen={false} />
      </div>
    );
  }

  return <>{children}</>;
}
