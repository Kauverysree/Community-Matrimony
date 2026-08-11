"use client";

import { useRouter } from "next/navigation";

import { useAuthStore } from "@/lib/stores/auth-store";
import { useUIStore } from "@/lib/stores/ui-store";

export function useAdminLogout() {
  const router = useRouter();
  const clearSession = useAuthStore((s) => s.clearSession);
  const openLoginModal = useUIStore((s) => s.openLoginModal);

  return () => {
    clearSession();
    router.push("/");
    openLoginModal();
  };
}
