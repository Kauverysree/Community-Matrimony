// Raw Web Push service worker (RFC 8030) - no Firebase SDK, no importScripts.
// The backend (services/notifications-service/app/webpush_service.py) sends
// standard VAPID-authenticated push messages directly, so all this needs is
// the two events every Push API implementation defines: `push` (a message
// arrived) and `notificationclick` (the user clicked the resulting OS
// notification). This single handler covers foreground AND background -
// unlike Firebase's SDK, which splits that into onMessage()/
// onBackgroundMessage() in two different places, raw Web Push always
// delivers here regardless of whether the tab is focused, so there's only
// one code path to keep correct.

self.addEventListener("push", (event) => {
  event.waitUntil(handlePush(event));
});

async function handlePush(event) {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    return;
  }

  const title = data.title || "Community Matrimony";
  const options = {
    body: data.body || "You have a new notification.",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    // Same id the backend generated for this event (see
    // notifications-service's PushSendRequest.notification_id) - a second
    // delivery of the same event (retry, multi-tab) replaces the existing
    // OS notification instead of stacking a duplicate.
    tag: data.notification_id,
    data,
  };

  const allClients = await clients.matchAll({ type: "window", includeUncontrolled: true });

  // Skip the OS popup when the message is already visible: a focused window
  // client currently sitting on this exact conversation's URL (see
  // navigateToConversation in lib/notifications/navigation.ts for the URL
  // shape) already renders the message live over the chat WebSocket, so an
  // OS notification on top would be a pure duplicate. Any other case
  // (different conversation open, app unfocused, no tab open at all) still
  // gets the OS popup. Reading each client's own URL rather than syncing
  // "active conversation" state into this worker via postMessage keeps this
  // correct even across service-worker restarts, which drop in-memory state.
  const conversationId = data.conversation_id;
  const isAlreadyVisible = allClients.some((client) => {
    if (!client.focused) return false;
    try {
      return new URL(client.url).searchParams.get("conversation") === conversationId;
    } catch {
      return false;
    }
  });

  if (!(conversationId && isAlreadyVisible)) {
    await self.registration.showNotification(title, options);
  }

  // Also hand the raw event to any open tab/PWA window so it can render an
  // in-app floating toast immediately - the OS notification above covers
  // "outside the app" (minimized, backgrounded, browser not focused); this
  // covers "inside the app" (a tab is open right now, focused or not). Both
  // come from this one push event rather than two separate mechanisms.
  for (const client of allClients) {
    client.postMessage({ type: "push-received", data });
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/dashboard/messages";
  const conversationId = event.notification.data?.conversation_id;

  event.waitUntil(
    (async () => {
      const allClients = await clients.matchAll({ type: "window", includeUncontrolled: true });
      const existing = allClients.find((c) => new URL(c.url).origin === self.location.origin);

      if (existing) {
        await existing.focus();
        if (conversationId) {
          // The already-open page can't be handed a new URL directly from
          // here - it navigates itself once it receives this.
          existing.postMessage({ type: "notification-click", conversationId, url });
        }
        return;
      }

      await clients.openWindow(url);
    })(),
  );
});
