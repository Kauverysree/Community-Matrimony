"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAuthStore } from "@/lib/stores/auth-store";
import { useUIStore } from "@/lib/stores/ui-store";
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
  const openLoginModal = useUIStore((state) => state.openLoginModal);

  const isAdmin = user?.roles.includes("admin") ?? false;

  useEffect(() => {
    if (BYPASS_FOR_PREVIEW) return;

    if (!user && !refreshToken) {
      router.replace("/");
      openLoginModal();
      return;
    }
    // Authenticated but lacks the admin role: the actual admin API calls are
    // already server-side gated (require_permission("rbac:manage")) — this
    // is just the client-side UX so a non-admin doesn't even see the form.
    if (user && !isAdmin) {
      router.replace("/dashboard");
    }
  }, [user, refreshToken, isAdmin, router, openLoginModal]);

  if (!BYPASS_FOR_PREVIEW && (!user || !isAdmin)) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <span className="text-sm text-zinc-500">Loading...</span>
      </div>
    );
  }

  return <>{children}</>;
}
