"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAuthStore } from "@/lib/stores/auth-store";
import { HeartLoader } from "@/components/shared/HeartLoader";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const refreshToken = useAuthStore((state) => state.refreshToken);

  useEffect(() => {
    // Providers has already finished its silent-refresh attempt by the time
    // this mounts, so an absent user + refresh token means truly logged out.
    // The landing page is the sign-in screen, so a redirect is all it takes.
    if (!user && !refreshToken) {
      router.replace("/");
    }
  }, [user, refreshToken, router]);

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-wed-blush">
        <HeartLoader fullScreen={false} />
      </div>
    );
  }

  return <>{children}</>;
}
