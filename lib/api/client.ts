import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

import { useAuthStore } from "@/lib/stores/auth-store";

const AUTH_API_URL = process.env.NEXT_PUBLIC_AUTH_API_URL ?? "http://localhost:8001/api/v1";

export const apiClient = axios.create({
  baseURL: AUTH_API_URL,
  headers: { "Content-Type": "application/json" },
});

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

apiClient.interceptors.request.use((config) => {
  const { accessToken } = useAuthStore.getState();
  if (accessToken) {
    config.headers.set("Authorization", `Bearer ${accessToken}`);
  }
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
    clearSession();
    throw error;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetriableRequestConfig | undefined;

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      // Only a hard redirect if a real session existed and just expired —
      // an anonymous request that never had a token to begin with (e.g.
      // previewing an admin page while logged out) should just surface its
      // own error state, not force-navigate the whole page away.
      const hadSession = !!useAuthStore.getState().refreshToken;
      try {
        pendingRefresh ??= refreshAccessToken().finally(() => {
          pendingRefresh = null;
        });
        const newAccessToken = await pendingRefresh;
        originalRequest.headers.set("Authorization", `Bearer ${newAccessToken}`);
        return apiClient(originalRequest);
      } catch {
        if (hadSession && typeof window !== "undefined") {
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
  return fallback;
}
