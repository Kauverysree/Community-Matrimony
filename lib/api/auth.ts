import { apiClient } from "@/lib/api/client";
import { DEMO_LOGIN_ENABLED } from "@/lib/config/demo-mode";
import type { AuthUser } from "@/lib/stores/auth-store";

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface LoginResponse {
  user: AuthUser;
  tokens: TokenPair;
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const { data } = await apiClient.post<LoginResponse>("/auth/login", { email, password });
  return data;
}

export async function register(email: string, password: string, phone?: string): Promise<AuthUser> {
  const { data } = await apiClient.post<AuthUser>("/auth/register", { email, password, phone });
  return data;
}

// TEMPORARY / INSECURE: hits the unauthenticated bootstrap endpoint so the
// admin panel UI can be previewed without an existing admin account. Gated
// by DEMO_LOGIN_ENABLED (see lib/config/demo-mode.ts) — the backend already
// 404s this route outside dev/staging/local/test, this keeps the frontend
// from even attempting the call in a build where the flag isn't set. Remove
// this call path (and the backend route it hits) before any real deployment.
export async function registerAdminBypass(email: string, password: string): Promise<AuthUser> {
  if (!DEMO_LOGIN_ENABLED) {
    throw new Error("registerAdminBypass is disabled outside demo/preview builds");
  }
  const { data } = await apiClient.post<AuthUser>("/auth/register-admin", { email, password });
  return data;
}

export async function logout(refreshToken: string): Promise<void> {
  await apiClient.post("/auth/logout", { refresh_token: refreshToken });
}

export async function getCurrentUser(): Promise<AuthUser> {
  const { data } = await apiClient.get<AuthUser>("/auth/me");
  return data;
}

export async function forgotPassword(email: string): Promise<{ message: string }> {
  const { data } = await apiClient.post<{ message: string }>("/auth/password/forgot", { email });
  return data;
}
