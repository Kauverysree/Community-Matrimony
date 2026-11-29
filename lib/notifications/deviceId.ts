"use client";

const DEVICE_ID_KEY = "cm_push_device_id";

/**
 * A UUID generated once per browser install and persisted in localStorage -
 * distinct from the FCM token itself, which FCM rotates periodically.
 * Registering with a stable device_id lets notifications-service treat a
 * token refresh as "update this row" instead of "create a new device and
 * leave the old token as an orphaned dead row" (see
 * services/notifications-service/app/models.py's PushDevice docstring).
 */
export function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "";
  const existing = window.localStorage.getItem(DEVICE_ID_KEY);
  if (existing) return existing;
  const id = crypto.randomUUID();
  window.localStorage.setItem(DEVICE_ID_KEY, id);
  return id;
}
