"use client";

import { useEffect, useRef, useState } from "react";

import { apiClient, ensureFreshAccessToken, isAuthRejectionError } from "@/lib/api/client";
import { getMyProfile } from "@/lib/api/profiles";
import { NotificationRouter } from "@/components/notifications/NotificationRouter";
import { registerPushNotifications } from "@/lib/notifications/registerPush";
import { hasAdminRole, useAuthStore, type AuthUser } from "@/lib/stores/auth-store";
import { useThemeStore } from "@/lib/stores/theme-store";
import { useLanguageStore } from "@/lib/stores/language-store";

export function Providers({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  // Set only when a *persisted* session (a refresh token exists) couldn't be
  // verified for a reason that says nothing about whether it's actually
  // valid - network error, backend unreachable/restarting, timeout. Distinct
  // from "genuinely logged out": that case clears the session below and
  // AdminGuard's existing redirect-to-login handles it, no banner needed.
  const [restoreError, setRestoreError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const hydrate = useAuthStore((state) => state.hydrate);
  const setSession = useAuthStore((state) => state.setSession);
  const setProfile = useAuthStore((state) => state.setProfile);
  const clearSession = useAuthStore((state) => state.clearSession);
  const hydrateTheme = useThemeStore((state) => state.hydrate);
  const hydrateLanguage = useLanguageStore((state) => state.hydrate);
  const userId = useAuthStore((state) => state.user?.id);
  const accessToken = useAuthStore((state) => state.accessToken);
  const pushRegisteredForUserId = useRef<string | null>(null);

  useEffect(() => {
    hydrateTheme();
    hydrateLanguage();
    hydrate();

    // The synchronous "nothing to restore" case is handled via a resolved
    // microtask rather than a bare setState() call in the effect body - an
    // effect should only set state from a callback reacting to something
    // external (a resolved/rejected promise, an event), not synchronously
    // in its own body (react-hooks/set-state-in-effect). Restructuring this
    // as an always-async restoreSession() achieves that uniformly for both
    // the "nothing to do" and "call the API" paths, without changing when
    // isReady actually flips to true for either case.
    let cancelled = false;

    async function restoreSession() {
      const { refreshToken } = useAuthStore.getState();
      if (!refreshToken) {
        return;
      }

      // On a fresh page load the access token only lives in memory and is
      // gone; use the persisted refresh token to silently re-establish a
      // session.
      try {
        // Through the shared, de-duplicated refresh: the backend rotates the
        // refresh token on every use, so a second concurrent refresh with
        // the same token (StrictMode's double effect, or an early 401 from
        // a page's own API call) would be rejected and log the user out.
        const accessToken = await ensureFreshAccessToken();
        const { data: user } = await apiClient.get<AuthUser>("/auth/me");
        setSession(user, accessToken, useAuthStore.getState().refreshToken ?? refreshToken);
        if (!hasAdminRole(user)) {
          // Members: load their own profile so dashboard pages can render
          // name/completion/status without each fetching it again. A 404
          // (login with no profile row yet) just leaves it null.
          try {
            setProfile(await getMyProfile());
          } catch {
            setProfile(null);
          }
        } else {
          setProfile(null);
        }
        if (!cancelled) setRestoreError(false);
      } catch (err) {
        if (isAuthRejectionError(err)) {
          // The server actively rejected this refresh token - it really is
          // dead. AdminGuard already redirects when both user and
          // refreshToken are empty, so clearing here is the correct, existing
          // "logged out" path.
          clearSession();
        } else if (!cancelled) {
          // Transient failure: keep the persisted refresh token intact so a
          // retry (or the next page load) can still succeed. Do NOT log the
          // user out for a problem that was never about their credentials.
          setRestoreError(true);
        }
      }
    }

    restoreSession().finally(() => {
      if (!cancelled) setIsReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [hydrate, setSession, setProfile, clearSession, hydrateTheme, hydrateLanguage, retryCount]);

  // Register (or re-register) this browser for push once a user is actually
  // signed in *and* an access token exists to authenticate the request with.
  // On page reload, hydrate() sets `user` from localStorage synchronously
  // while accessToken is only populated later by restoreSession()'s async
  // refresh call - gating on accessToken too (not just userId) avoids firing
  // registerPushDevice() before there's a token to send, which the backend
  // would reject with 401. Keyed by user id so it fires at most once per
  // login, not on every re-render or silent token refresh.
  useEffect(() => {
    if (!userId || !accessToken || pushRegisteredForUserId.current === userId) return;
    pushRegisteredForUserId.current = userId;
    void registerPushNotifications();
  }, [userId, accessToken]);

  if (!isReady) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <span className="text-muted">Loading...</span>
      </div>
    );
  }

  if (restoreError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
        <span className="text-muted text-sm">Couldn&apos;t verify your session. Check your connection and try again.</span>
        <button
          type="button"
          className="rounded-md border border-current px-3 py-1.5 text-sm underline"
          onClick={() => {
            setIsReady(false);
            setRestoreError(false);
            setRetryCount((count) => count + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <>
      <NotificationRouter />
      {children}
    </>
  );
}
