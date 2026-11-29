"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { electronAPI } from "@/lib/electron/isElectron";
import { getActiveConversationId, navigateToConversation, registerRouter } from "@/lib/notifications/navigation";

/**
 * Mounted once in app/providers.tsx. Has no UI - it exists purely to give
 * the notification-click handling in the service worker (public/push-sw.js)
 * and the Electron IPC bridge (apps/desktop/main.js) a way to trigger an
 * in-app navigation, since neither of those run inside a React render and
 * so can't call useRouter() directly.
 */
export function NotificationRouter() {
  const router = useRouter();

  useEffect(() => {
    registerRouter((url) => router.push(url));
  }, [router]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    function onMessage(event: MessageEvent) {
      if (event.data?.type === "notification-click" && event.data.conversationId) {
        navigateToConversation(event.data.conversationId);
        return;
      }
      // Fired by push-sw.js on every push, in addition to the OS
      // notification it already showed - this is the "floating inside the
      // app" half: an in-page toast so a push doesn't only ever show up as
      // a system tray bubble the user might not notice while actively
      // using the app.
      if (event.data?.type === "push-received") {
        const data = event.data.data ?? {};
        const conversationId: string | undefined = data.conversation_id;
        // Already visible in the open thread - a toast on top would be a
        // duplicate of what upsertMessage() already rendered there.
        if (conversationId && conversationId === getActiveConversationId() && document.hasFocus()) return;

        toast.message(data.title || "New notification", {
          description: data.body,
          action: conversationId
            ? { label: "Open", onClick: () => navigateToConversation(conversationId) }
            : undefined,
        });
      }
    }
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    const api = electronAPI();
    if (!api) return;
    return api.onNavigate((conversationId) => navigateToConversation(conversationId));
  }, []);

  return null;
}
