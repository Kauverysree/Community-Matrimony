"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAuthStore } from "@/lib/stores/auth-store";
import { useUIStore } from "@/lib/stores/ui-store";
import { HeartLoader } from "@/components/shared/HeartLoader";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const openLoginModal = useUIStore((state) => state.openLoginModal);

  useEffect(() => {
    // Providers has already finished its silent-refresh attempt by the time
    // this mounts, so an absent user + refresh token means truly logged out.
    // Login only happens via the modal now, so send them home and pop it open.
    if (!user && !refreshToken) {
      router.replace("/");
      openLoginModal();
    }
  }, [user, refreshToken, router, openLoginModal]);

  if (!user) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <HeartLoader fullScreen={false} />
      </div>
    );
  }

  return <>{children}</>;
}
