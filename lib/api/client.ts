import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

import { useAuthStore } from "@/lib/stores/auth-store";

import { AUTH_API_URL, HOROSCOPE_API_URL, REVENUE_API_URL } from "@/lib/api/endpoints";

export const apiClient = axios.create({
  baseURL: AUTH_API_URL,
  headers: { "Content-Type": "application/json" },
});

// Lightweight client for revenue-service: read-only dashboard aggregation
// doesn't need the full refresh-token retry dance apiClient has above (a
// 401 here just means "show empty state"), but it still needs the same
// bearer token, since every service verifies JWTs issued by auth-service
// against the same shared secret.
function createServiceClient(baseURL: string) {
  const client = axios.create({ baseURL, headers: { "Content-Type": "application/json" } });
  client.interceptors.request.use((config) => {
    const { accessToken } = useAuthStore.getState();
    if (accessToken) {
      config.headers.set("Authorization", `Bearer ${accessToken}`);
    }
    return config;
  });
  return client;
}

export const revenueApiClient = createServiceClient(
  REVENUE_API_URL,
);

// horoscope-service - active horoscope preview template config, and the
// Admin/Super Admin template editor (see lib/api/horoscope.ts).
export const horoscopeApiClient = createServiceClient(
  HOROSCOPE_API_URL,
);

// A refresh-token call can fail two very different ways: the server actively
// rejected it (expired/invalid/revoked token, or the user no longer exists -
// 401/404), or the call never reached the server at all (network error,
// backend restarting, timeout - no `response`, or a 5xx). Only the former
// means the session is actually invalid; the latter is transient and must
// not log the user out (see providers.tsx::restoreSession and the response
// interceptor below).
export function isAuthRejectionError(error: unknown): boolean {
  return axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 404);
}

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _requestedAt?: number;
}

// Dev-only diagnostic trail for auth-related request failures - never logs
// token values, just presence/absence and timing, so it's safe to leave on.
const AUTH_LOG_ENABLED = process.env.NODE_ENV !== "production";
function logAuthEvent(event: string, details: Record<string, unknown>) {
  if (AUTH_LOG_ENABLED) {
    // eslint-disable-next-line no-console
    console.debug(`[auth] ${event}`, details);
  }
}

apiClient.interceptors.request.use((config) => {
  const { accessToken } = useAuthStore.getState();
  if (accessToken) {
    config.headers.set("Authorization", `Bearer ${accessToken}`);
  }
  (config as RetriableRequestConfig)._requestedAt = Date.now();
  logAuthEvent("request_sent", { endpoint: config.url, hasAccessToken: !!accessToken });
  return config;
});

// Refresh calls happen on a bare axios instance so the response interceptor
// below never intercepts them and creates an infinite retry loop.
const refreshClient = axios.create({ baseURL: AUTH_API_URL });

let pendingRefresh: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const { refreshToken, setAccessToken, clearSession } = useAuthStore.getState();
  if (!refreshToken) {
    clearSession();
    throw new Error("No refresh token available");
  }

  try {
    const { data } = await refreshClient.post<{ access_token: string; refresh_token: string }>(
      "/auth/refresh-token",
      { refresh_token: refreshToken },
    );
    setAccessToken(data.access_token);
    // The backend rotates the refresh token on every use; persist the new one.
    useAuthStore.setState({ refreshToken: data.refresh_token });
    if (typeof window !== "undefined") {
      window.localStorage.setItem("cm_refresh_token", data.refresh_token);
    }
    return data.access_token;
  } catch (error) {
    // Only a real rejection means the session is actually dead. A network
    // error / backend outage must not wipe an otherwise-valid refresh token -
    // that would permanently log the user out of a session that was fine,
    // just because the server was briefly unreachable.
    if (isAuthRejectionError(error)) {
      clearSession();
    }
    throw error;
  }
}

// Shared by chatApiClient/notificationsApiClient (see lib/api/chat.ts,
// lib/api/notifications.ts): those clients deliberately skip apiClient's
// full 401-retry-then-redirect dance (a 401 there shouldn't force-navigate
// the user away from whatever they're doing), but they still share the same
// refresh token as apiClient - so a merely-expired (not actually dead)
// access token should silently refresh and retry rather than surfacing as a
// hard failure. Deduped via the same `pendingRefresh` apiClient's own
// interceptor uses, so concurrent 401s across clients trigger one refresh.
export function ensureFreshAccessToken(): Promise<string> {
  pendingRefresh ??= refreshAccessToken().finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

apiClient.interceptors.response.use(
  (response) => {
    logAuthEvent("response_ok", { endpoint: response.config.url, status: response.status });
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as RetriableRequestConfig | undefined;
    logAuthEvent("response_error", { endpoint: originalRequest?.url, status: error.response?.status });

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      logAuthEvent("request_401", {
        endpoint: originalRequest.url,
        requestTimeMs: originalRequest._requestedAt ? Date.now() - originalRequest._requestedAt : undefined,
        hadAccessToken: !!useAuthStore.getState().accessToken,
        responseStatus: error.response?.status,
      });
      // Only a hard redirect if a real session existed and just expired -
      // an anonymous request that never had a token to begin with (e.g.
      // previewing an admin page while logged out) should just surface its
      // own error state, not force-navigate the whole page away.
      const hadSession = !!useAuthStore.getState().refreshToken;
      try {
        pendingRefresh ??= refreshAccessToken().finally(() => {
          pendingRefresh = null;
        });
        const newAccessToken = await pendingRefresh;
        logAuthEvent("refresh_succeeded", { endpoint: originalRequest.url });
        originalRequest.headers.set("Authorization", `Bearer ${newAccessToken}`);
        return apiClient(originalRequest);
      } catch (refreshError) {
        // Same distinction as refreshAccessToken() above: only force a
        // logout redirect when the refresh was actually rejected, not when
        // it merely couldn't reach the backend. Also treat "no refresh token
        // left" (set by refreshAccessToken on a genuine rejection) as
        // grounds to redirect, since that state IS a real logout.
        const genuinelyUnauthorized =
          isAuthRejectionError(refreshError) || !useAuthStore.getState().refreshToken;
        logAuthEvent("refresh_failed", {
          endpoint: originalRequest.url,
          genuinelyUnauthorized,
          willRedirect: genuinelyUnauthorized && hadSession,
        });
        if (genuinelyUnauthorized && hadSession && typeof window !== "undefined") {
          window.location.href = "/";
        }
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  },
);

export interface ApiErrorPayload {
  error: { code: string; message: string };
}

export function extractApiErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(error)) {
    const payload = error.response?.data as ApiErrorPayload | undefined;
    return payload?.error?.message ?? fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
