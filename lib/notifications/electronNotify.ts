"use client";

import { electronAPI, isElectron } from "@/lib/electron/isElectron";
import { getActiveConversationId } from "@/lib/notifications/navigation";
import type { ChatMessage } from "@/lib/api/chat";

/**
 * Forwards a chat WS `message.new` event to the Electron main process (see
 * apps/desktop/main.js), which shows a native Windows notification only if
 * the window isn't currently focused on this exact conversation. This is
 * Electron's entire notification pipeline - it never touches FCM (see
 * registerPush.ts's docstring for why that's a deliberate split, not a gap).
 */
export function notifyElectronOfNewMessage(
  conversationId: string,
  message: ChatMessage,
  senderName: string | undefined,
): void {
  const api = electronAPI();
  if (!isElectron() || !api) return;

  // Same "don't pop a notification for a message already visible" rule the
  // browser/PWA foreground handler applies (see registerPush.ts) - checked
  // here too since Electron's IPC path is otherwise independent of it.
  if (conversationId === getActiveConversationId() && document.hasFocus()) return;

  api.notifyNewMessage({
    notificationId: message.id,
    title: senderName ? `New message from ${senderName}` : "New message",
    body: message.content.slice(0, 100),
    conversationId,
    senderId: message.sender_id,
    url: `/dashboard/messages?conversation=${conversationId}`,
  });
}
