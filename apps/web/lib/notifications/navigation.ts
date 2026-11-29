"use client";

import { useChatStore } from "@/lib/stores/chat-store";

// Set once, at startup, by NotificationRouter (a client component mounted
// inside app/providers.tsx, which is the only place with access to
// Next.js's router outside of a render). Everything below this module is
// plain, non-component code - the FCM foreground handler, the SW message
// listener, and the Electron IPC bridge all need to trigger a navigation
// from contexts that aren't React components themselves.
let routerPush: ((url: string) => void) | null = null;

export function registerRouter(push: (url: string) => void): void {
  routerPush = push;
}

/** What ChatThread currently has open - used to suppress a popup for a
 * message that's already visible live in the open conversation (see
 * registerPush.ts's onMessage handler and electronNotify.ts). */
export function getActiveConversationId(): string | null {
  return useChatStore.getState().activeConversationId;
}

export function navigateToConversation(conversationId: string): void {
  const url = `/dashboard/messages?conversation=${conversationId}`;
  if (routerPush) {
    routerPush(url);
  } else if (typeof window !== "undefined") {
    window.location.assign(url);
  }
}
