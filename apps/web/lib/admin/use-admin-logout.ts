"use client";

import { useRouter } from "next/navigation";

import { useAuthStore } from "@/lib/stores/auth-store";

export function useAdminLogout() {
  const router = useRouter();
  const clearSession = useAuthStore((s) => s.clearSession);

  return () => {
    clearSession();
    router.replace("/");
  };
}
