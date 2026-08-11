"use client";

import { useEffect, useState } from "react";

import { apiClient } from "@/lib/api/client";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useThemeStore } from "@/lib/stores/theme-store";
import { useLanguageStore } from "@/lib/stores/language-store";

export function Providers({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const hydrate = useAuthStore((state) => state.hydrate);
  const setSession = useAuthStore((state) => state.setSession);
  const clearSession = useAuthStore((state) => state.clearSession);
  const hydrateTheme = useThemeStore((state) => state.hydrate);
  const hydrateLanguage = useLanguageStore((state) => state.hydrate);

  useEffect(() => {
    hydrateTheme();
    hydrateLanguage();
    hydrate();

    // The synchronous "nothing to restore" case is handled via a resolved
    // microtask rather than a bare setState() call in the effect body — an
    // effect should only set state from a callback reacting to something
    // external (a resolved/rejected promise, an event), not synchronously
    // in its own body (react-hooks/set-state-in-effect). Restructuring this
    // as an always-async restoreSession() achieves that uniformly for both
    // the "nothing to do" and "call the API" paths, without changing when
    // isReady actually flips to true for either case.
    let cancelled = false;

    async function restoreSession() {
      const { refreshToken } = useAuthStore.getState();
      // The admin-login preview bypass persists a sentinel token instead of a
      // real one — there's no backend session to refresh, so skip straight
      // past the network round-trip instead of waiting on a doomed request.
      if (!refreshToken || refreshToken === "preview-refresh-token") {
        return;
      }

      // On a fresh page load the access token only lives in memory and is
      // gone; use the persisted refresh token to silently re-establish a
      // session.
      try {
        const { data } = await apiClient.post<{ access_token: string; refresh_token: string }>(
          "/auth/refresh-token",
          { refresh_token: refreshToken },
        );
        useAuthStore.setState({ accessToken: data.access_token, refreshToken: data.refresh_token });
        const { data: user } = await apiClient.get("/auth/me");
        setSession(user, data.access_token, data.refresh_token);
      } catch {
        clearSession();
      }
    }

    restoreSession().finally(() => {
      if (!cancelled) setIsReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [hydrate, setSession, clearSession, hydrateTheme, hydrateLanguage]);

  if (!isReady) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <span className="text-sm text-zinc-500 dark:text-zinc-400">Loading...</span>
      </div>
    );
  }

  return <>{children}</>;
}
