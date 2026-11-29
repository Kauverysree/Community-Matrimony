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
  if (process.env.NODE_ENV !== "production") {
    // eslint-disable-next-line no-console
    console.debug("[auth] login_response", {
      userId: data.user.id,
      roles: data.user.roles,
      hasAccessToken: !!data.tokens.access_token,
      hasRefreshToken: !!data.tokens.refresh_token,
      expiresIn: data.tokens.expires_in,
    });
  }
  return data;
}

export interface RegisterPayload {
  email: string;
  password: string;
  phone?: string;
  // Member self-registration: when profile_type is set the backend also
  // creates the member's own (pending_approval) bride/groom profile row.
  full_name?: string;
  profile_type?: "bride" | "groom";
  date_of_birth?: string; // ISO date, YYYY-MM-DD
}

export async function register(payload: RegisterPayload): Promise<AuthUser> {
  const { data } = await apiClient.post<AuthUser>("/auth/register", payload);
  return data;
}

// TEMPORARY / INSECURE: hits the unauthenticated bootstrap endpoint so the
// admin panel UI can be previewed without an existing admin account. Gated
// by DEMO_LOGIN_ENABLED (see lib/config/demo-mode.ts) - the backend 404s
// this route unless ENABLE_DEMO_ADMIN_REGISTER=true (and never in
// production), this keeps the frontend from even attempting the call in a
// build where the flag isn't set.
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

export async function resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
  const { data } = await apiClient.post<{ message: string }>("/auth/password/reset", {
    token,
    new_password: newPassword,
  });
  return data;
}

// Email / phone verification for the signed-in member (auth-service
// POST /auth/otp/send + /auth/otp/verify). The code is delivered through
// notifications-service; in local dev without SMTP/SMS it is logged there.
export type VerificationPurpose = "email_verification" | "phone_verification";

export async function sendVerificationOtp(userId: string, purpose: VerificationPurpose): Promise<{ message: string }> {
  const { data } = await apiClient.post<{ message: string }>("/auth/otp/send", {
    user_id: userId,
    purpose,
    channel: purpose === "email_verification" ? "email" : "sms",
  });
  return data;
}

export async function verifyOtp(userId: string, purpose: VerificationPurpose, code: string): Promise<{ message: string }> {
  const { data } = await apiClient.post<{ message: string }>("/auth/otp/verify", { user_id: userId, purpose, code });
  return data;
}

// `identifier` is an email or a phone number - the backend detects which and
// routes the code over the matching channel (email vs SMS).
export async function requestLoginOtp(identifier: string): Promise<{ message: string }> {
  const { data } = await apiClient.post<{ message: string }>("/auth/otp/login/request", { identifier });
  return data;
}

export async function verifyLoginOtp(identifier: string, code: string): Promise<LoginResponse> {
  const { data } = await apiClient.post<LoginResponse>("/auth/otp/login/verify", { identifier, code });
  return data;
}
