import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

import { ensureFreshAccessToken } from "@/lib/api/client";
import { useAuthStore } from "@/lib/stores/auth-store";

import { NOTIFICATIONS_API_URL } from "@/lib/api/endpoints";

// Same lightweight pattern as chatApiClient (see lib/api/chat.ts): a bearer
// token on every request, one refresh-and-retry on a 401 via the shared
// refresh flow, no redirect-on-failure - device registration is best-effort,
// not gating any user flow.
export const notificationsApiClient = axios.create({
  baseURL: NOTIFICATIONS_API_URL,
  headers: { "Content-Type": "application/json" },
});
notificationsApiClient.interceptors.request.use((config) => {
  const { accessToken } = useAuthStore.getState();
  if (accessToken) {
    config.headers.set("Authorization", `Bearer ${accessToken}`);
  }
  return config;
});

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

notificationsApiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetriableRequestConfig | undefined;
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const newAccessToken = await ensureFreshAccessToken();
        originalRequest.headers.set("Authorization", `Bearer ${newAccessToken}`);
        return notificationsApiClient(originalRequest);
      } catch {
        return Promise.reject(error);
      }
    }
    return Promise.reject(error);
  },
);

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export async function registerPushDevice(
  deviceId: string,
  subscription: PushSubscriptionPayload,
  platform = "web",
): Promise<void> {
  await notificationsApiClient.post("/notifications/devices", { device_id: deviceId, subscription, platform });
}

export async function unregisterPushDevice(deviceId: string): Promise<void> {
  await notificationsApiClient.delete(`/notifications/devices/${encodeURIComponent(deviceId)}`);
}

export interface NotificationEntry {
  id: string;
  recipient_id: string;
  type: string;
  subject: string | null;
  message: string;
  status: string;
  sent_at: string | null;
  read_at: string | null;
  created_at: string;
  extra: Record<string, string> | null;
}

// Backs the bell icon / notifications page - every signed-in user reads
// their own history via GET /me (self-scoped, see
// services/notifications-service/app/api.py), not the admin-only
// GET /{recipient_id} endpoint.
export async function listMyNotifications(limit = 50): Promise<NotificationEntry[]> {
  const { data } = await notificationsApiClient.get<NotificationEntry[]>("/notifications/me", { params: { limit } });
  return data;
}

export async function getUnreadNotificationCount(): Promise<number> {
  const { data } = await notificationsApiClient.get<{ count: number }>("/notifications/me/unread-count");
  return data.count;
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  await notificationsApiClient.post(`/notifications/me/${notificationId}/read`);
}

export async function markAllNotificationsRead(): Promise<void> {
  await notificationsApiClient.post("/notifications/me/read-all");
}
