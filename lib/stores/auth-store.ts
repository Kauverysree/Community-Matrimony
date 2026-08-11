import { create } from "zustand";

export interface AuthUser {
  id: string;
  email: string;
  phone: string | null;
  is_active: boolean;
  is_email_verified: boolean;
  is_phone_verified: boolean;
  roles: string[];
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isInitialized: boolean;
  setSession: (user: AuthUser, accessToken: string, refreshToken: string, persist?: boolean) => void;
  setAccessToken: (accessToken: string) => void;
  clearSession: () => void;
  hydrate: () => void;
}

const REFRESH_TOKEN_KEY = "cm_refresh_token";
const USER_KEY = "cm_user";

// Sentinel used by the demo/preview login bypasses (see LoginModal +
// lib/config/demo-mode.ts) instead of a real backend-issued token. It is
// never a well-formed JWT by design, so it's explicitly exempted from the
// JWT validation below rather than being treated as tampered.
const PREVIEW_REFRESH_TOKEN = "preview-refresh-token";

function base64UrlDecode(segment: string): string {
  const padded = segment.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(segment.length / 4) * 4, "=");
  return atob(padded);
}

/**
 * Client-side-only hardening for a refresh token pulled out of localStorage:
 * checks it is at least *shaped* like a JWT (three base64url segments whose
 * header/payload decode as JSON) and, if it carries an `exp` claim, that the
 * claim hasn't passed. This does NOT verify the token's signature (the
 * frontend has no way to do that) and does NOT change where the token is
 * stored — it only avoids trusting a stored value that is already known to
 * be unusable (expired) or not a token at all (malformed/tampered), instead
 * of firing a refresh request that would fail anyway.
 */
function isRefreshTokenUsable(token: string): boolean {
  if (token === PREVIEW_REFRESH_TOKEN) return true;

  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((part) => part.length === 0)) return false;

  try {
    JSON.parse(base64UrlDecode(parts[0])); // header must be valid JSON
    const payload = JSON.parse(base64UrlDecode(parts[1])) as { exp?: unknown };
    if (typeof payload.exp === "number") {
      return payload.exp * 1000 > Date.now();
    }
    return true; // no exp claim to check — shape is valid, let the server decide
  } catch {
    return false; // not valid base64/JSON — malformed or tampered
  }
}

function wipeStoredSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  document.cookie = "cm_has_session=; path=/; max-age=0";
  document.cookie = "cm_is_admin=; path=/; max-age=0";
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isInitialized: false,

  setSession: (user, accessToken, refreshToken, persist = true) => {
    if (typeof window !== "undefined") {
      // "Keep me logged in" unchecked: skip localStorage so the refresh
      // token disappears once the tab/browser closes, session-only.
      if (persist) {
        window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
        window.localStorage.setItem(USER_KEY, JSON.stringify(user));
      }
      document.cookie = "cm_has_session=1; path=/; max-age=2592000; samesite=lax";
      document.cookie = `cm_is_admin=${user.roles.includes("admin") ? "1" : "0"}; path=/; max-age=2592000; samesite=lax`;
    }
    set({ user, accessToken, refreshToken });
  },

  setAccessToken: (accessToken) => set({ accessToken }),

  clearSession: () => {
    wipeStoredSession();
    set({ user: null, accessToken: null, refreshToken: null });
  },

  hydrate: () => {
    if (typeof window === "undefined") return;
    const refreshToken = window.localStorage.getItem(REFRESH_TOKEN_KEY);
    const rawUser = window.localStorage.getItem(USER_KEY);

    if (refreshToken && !isRefreshTokenUsable(refreshToken)) {
      // Expired or malformed/tampered — force logout instead of handing a
      // dead/untrustworthy token to the refresh flow. Does NOT resolve the
      // underlying exposure of storing the token in localStorage (readable
      // by any script that can run on the page, e.g. via XSS) — see the
      // remediation report for that caveat; this only shrinks the window in
      // which a stale or corrupted token gets used.
      wipeStoredSession();
      set({ user: null, accessToken: null, refreshToken: null, isInitialized: true });
      return;
    }

    let user: AuthUser | null = null;
    try {
      user = rawUser ? (JSON.parse(rawUser) as AuthUser) : null;
    } catch {
      // Corrupted user record alongside a fine token — drop just the user,
      // the refresh flow (providers.tsx) will re-fetch /auth/me anyway.
      user = null;
    }

    set({ refreshToken, user, isInitialized: true });
  },
}));
