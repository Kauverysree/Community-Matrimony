"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { LoginCard } from "@/components/auth/LoginCard";
import { HeartLoader } from "@/components/shared/HeartLoader";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useUIStore } from "@/lib/stores/ui-store";

/**
 * The landing page is the sign-in screen. Providers has already finished its
 * silent session restore before this mounts, so a present `user` means
 * "already signed in" - send them straight to their home instead of showing
 * a login form.
 */
export function LandingLogin() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isLoginModalOpen = useUIStore((state) => state.isLoginModalOpen);
  const closeLoginModal = useUIStore((state) => state.closeLoginModal);

  // This page *is* the login screen, so if the modal was opened elsewhere
  // (e.g. /register) before navigating here, dismiss it instead of showing
  // the same card twice.
  useEffect(() => {
    if (isLoginModalOpen) closeLoginModal();
  }, [isLoginModalOpen, closeLoginModal]);

  useEffect(() => {
    if (!user) return;
    const isAdmin = user.roles.some((role) => role === "admin" || role === "super_admin");
    router.replace(isAdmin ? "/admin" : "/dashboard");
  }, [user, router]);

  if (user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-wed-blush">
        <HeartLoader fullScreen={false} />
      </div>
    );
  }

  return (
    <main className="min-h-screen w-full">
      <LoginCard variant="fullscreen" />
    </main>
  );
}
