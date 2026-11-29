"use client";

import { registerPushDevice, type PushSubscriptionPayload } from "@/lib/api/notifications";
import { getOrCreateDeviceId } from "@/lib/notifications/deviceId";
import { isElectron } from "@/lib/electron/isElectron";

// Converts the VAPID public key (base64url, as issued by
// services/notifications-service - see its .env.example) into the raw byte
// array PushManager.subscribe() expects for applicationServerKey. Standard
// conversion every Web Push implementation needs; not push-specific magic.
function urlBase64ToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/**
 * Requests notification permission, subscribes this browser to Web Push
 * (raw VAPID, RFC 8030/8292 - not Firebase Cloud Messaging: see
 * services/notifications-service/app/webpush_service.py for why), and hands
 * the subscription to notifications-service so chat-service can reach this
 * device. Resolves to false rather than throwing on any failure - push is a
 * "nice to have" that must never block or break a logged-in user's session
 * (see app/providers.tsx, the only caller).
 *
 * Never called at all inside the Electron shell: Electron's BrowserWindow
 * doesn't implement the Push API the same way a real browser does, and it
 * doesn't need to - it gets notifications through the existing chat
 * WebSocket + IPC bridge instead (see lib/notifications/electronNotify.ts).
 * That split is also what keeps a user who has both a browser tab AND the
 * desktop app open from getting the same message twice: browser/PWA only
 * ever talk to the Push API, Electron only ever talks to its own native
 * API, and neither one knows the other exists.
 */
// Masks a sensitive string down to its first/last few characters for console
// output (e.g. "BJ5NJVne...oIYfE") - never log a full subscription endpoint
// or key, but keep enough visible to eyeball whether two logs are the same
// value or spot an obviously-wrong one (empty, truncated, wrong length).
function mask(value: string, head = 8, tail = 6): string {
  if (value.length <= head + tail) return value;
  return `${value.slice(0, head)}...${value.slice(-tail)}`;
}

export async function registerPushNotifications(): Promise<boolean> {
  if (isElectron()) {
    console.info("[Push] Skipped: running inside Electron shell");
    return false;
  }
  if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    console.warn("[Push] Skipped: browser lacks Notification/serviceWorker/PushManager support");
    return false;
  }

  try {
    const permission = await Notification.requestPermission();
    console.info(`[Push] Permission: ${permission}`);
    if (permission !== "granted") return false;

    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    console.info(`[Push] VAPID key: ${vapidPublicKey ? "present" : "MISSING"}`);
    if (!vapidPublicKey) {
      console.error("[Push] Aborting: NEXT_PUBLIC_VAPID_PUBLIC_KEY is not set in the running bundle (check .env.local and restart `next dev`)");
      return false;
    }

    const registration = await navigator.serviceWorker.register("/push-sw.js");
    await navigator.serviceWorker.ready;
    console.info(`[Push] Service worker: registered (scope=${registration.scope})`);

    // Reuse an existing subscription if the browser already has one for this
    // exact applicationServerKey - subscribe() is idempotent in that case
    // and just returns it. But if a subscription exists under a *different*
    // key (e.g. VAPID_PUBLIC_KEY was regenerated/rotated, or this install
    // still carries a subscription from an earlier version of this key),
    // Chrome throws InvalidStateError rather than silently replacing it -
    // "A subscription with a different applicationServerKey... already
    // exists; to change the applicationServerKey, unsubscribe then
    // resubscribe." So that exact case is handled explicitly here instead
    // of leaving it to the catch-all below, which used to swallow it.
    console.info("[Push] Calling pushManager.subscribe()");
    let subscription: PushSubscription;
    try {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "InvalidStateError") {
        console.warn("[Push] Existing subscription uses a different VAPID key; unsubscribing and retrying");
        const stale = await registration.pushManager.getSubscription();
        await stale?.unsubscribe();
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      } else {
        throw err;
      }
    }
    const subJson = subscription.toJSON() as PushSubscriptionPayload;
    console.info(`[Push] Subscription received: endpoint=${mask(subJson.endpoint)}`);

    const deviceId = getOrCreateDeviceId();
    const isPwaStandalone = window.matchMedia("(display-mode: standalone)").matches;
    console.info(`[Push] Registering subscription with backend (device_id=${mask(deviceId, 4, 4)})`);
    await registerPushDevice(deviceId, subJson, isPwaStandalone ? "pwa" : "web");
    console.info("[Push] Backend registration: success");

    return true;
  } catch (err) {
    // Permission dialogs dismissed, unsupported browser quirks, a
    // momentarily unreachable notifications-service - none of it should
    // surface to the user or interrupt sign-in, but it must be visible in
    // the console for debugging (this used to be a bare `catch {}` that
    // swallowed the actual failure reason entirely).
    console.error("[Push] Registration failed:", err);
    return false;
  }
}
