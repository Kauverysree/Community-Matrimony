"use client";

import { useCallback, useEffect, useRef } from "react";

import { CHAT_WS_URL, listMessages, markConversationRead, sendMessageRest, type ChatMessage } from "@/lib/api/chat";
import { notifyElectronOfNewMessage } from "@/lib/notifications/electronNotify";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useChatStore } from "@/lib/stores/chat-store";

const MAX_RECONNECT_DELAY_MS = 15_000;
const BASE_RECONNECT_DELAY_MS = 1_000;
const MAX_RECONNECT_ATTEMPTS = 8;

type InboundEvent = { event: string; data: Record<string, unknown> };

/**
 * Owns exactly one live WebSocket connection, to the currently-open
 * conversation (see app/ws/chat_ws.py - the endpoint is scoped to a single
 * conversation_id, not a global user channel). Handles auth (token as a
 * query param - browsers can't set custom headers on the WS handshake),
 * automatic reconnection with exponential backoff, and a REST catch-up
 * fetch after every reconnect so a gap in the socket never means a lost
 * message (plan section 13/14).
 */
export function useChatSocket(conversationId: string | null) {
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intentionalCloseRef = useRef(false);
  const hasConnectedOnceRef = useRef(false);

  const setWsStatus = useChatStore((s) => s.setWsStatus);
  const upsertMessage = useChatStore((s) => s.upsertMessage);
  const updateMessageStatus = useChatStore((s) => s.updateMessageStatus);
  const markMessagesReadUpTo = useChatStore((s) => s.markMessagesReadUpTo);
  const setTyping = useChatStore((s) => s.setTyping);
  const setOnline = useChatStore((s) => s.setOnline);

  const catchUp = useCallback(
    async (id: string) => {
      try {
        const page = await listMessages(id, { limit: 50 });
        for (const message of page.messages) upsertMessage(id, message);
      } catch {
        // Best-effort: the live socket will still deliver new messages; a
        // failed catch-up just means a possible gap until the next success.
      }
    },
    [upsertMessage],
  );

  useEffect(() => {
    if (!conversationId) {
      setWsStatus("closed");
      return;
    }

    intentionalCloseRef.current = false;
    reconnectAttemptRef.current = 0;

    function connect() {
      const { accessToken } = useAuthStore.getState();
      if (!accessToken || !conversationId) return;

      setWsStatus(reconnectAttemptRef.current > 0 ? "reconnecting" : "connecting");
      const wsUrl = `${CHAT_WS_URL}/ws/chat/${conversationId}?token=${encodeURIComponent(accessToken)}`;
      const socket = new WebSocket(wsUrl);
      socketRef.current = socket;

      socket.onopen = () => {
        setWsStatus("open");
        const wasReconnect = hasConnectedOnceRef.current;
        hasConnectedOnceRef.current = true;
        reconnectAttemptRef.current = 0;
        if (wasReconnect) void catchUp(conversationId);
      };

      socket.onmessage = (event) => {
        let parsed: InboundEvent;
        try {
          parsed = JSON.parse(event.data as string) as InboundEvent;
        } catch {
          return;
        }
        const { event: eventType, data } = parsed;

        switch (eventType) {
          case "message.new": {
            const message = data as unknown as ChatMessage;
            upsertMessage(conversationId, message);
            const currentUserId = useAuthStore.getState().user?.id;
            if (message.sender_id !== currentUserId) {
              const senderName = useChatStore.getState().nameByUserId[message.sender_id];
              notifyElectronOfNewMessage(conversationId, message, senderName);
            }
            break;
          }
          case "message.delivered":
            updateMessageStatus(conversationId, data.message_id as string, "delivered");
            break;
          case "message.read":
            markMessagesReadUpTo(conversationId, (data.read_at as string) ?? new Date().toISOString());
            break;
          case "typing.start":
            setTyping(conversationId, true);
            break;
          case "typing.stop":
            setTyping(conversationId, false);
            break;
          case "presence.online":
            setOnline(data.user_id as string, true);
            break;
          case "presence.offline":
            setOnline(data.user_id as string, false);
            break;
          default:
            break;
        }
      };

      socket.onclose = () => {
        socketRef.current = null;
        if (intentionalCloseRef.current) {
          setWsStatus("closed");
          return;
        }
        if (reconnectAttemptRef.current >= MAX_RECONNECT_ATTEMPTS) {
          setWsStatus("failed");
          return;
        }
        setWsStatus("reconnecting");
        const delay = Math.min(
          BASE_RECONNECT_DELAY_MS * 2 ** reconnectAttemptRef.current,
          MAX_RECONNECT_DELAY_MS,
        );
        reconnectAttemptRef.current += 1;
        reconnectTimerRef.current = setTimeout(connect, delay);
      };

      socket.onerror = () => {
        // onclose fires right after with the real reconnect logic; nothing
        // additional to do here beyond letting that handler run.
      };
    }

    connect();

    return () => {
      intentionalCloseRef.current = true;
      hasConnectedOnceRef.current = false;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [conversationId, catchUp, setWsStatus, upsertMessage, updateMessageStatus, markMessagesReadUpTo, setTyping, setOnline]);

  const sendChatMessage = useCallback(
    async (content: string) => {
      if (!conversationId) return;
      const trimmed = content.trim();
      if (!trimmed) return;

      // Always over REST, never over the WebSocket: a REST call gives an
      // unambiguous success/failure the caller can act on (show an error,
      // restore the draft) - sending over a WS frame is fire-and-forget, so
      // if that connection is quietly broken (auth race, dropped socket,
      // reconnect in progress) the message vanishes with no signal to the
      // user at all. The WS stays in use for *receiving* live pushes
      // (typing, presence, the other participant's messages) - persistence
      // must not depend on the live connection either way (plan section 6).
      const clientMessageId = crypto.randomUUID();
      const message = await sendMessageRest(conversationId, trimmed, clientMessageId);
      upsertMessage(conversationId, message);
    },
    [conversationId, upsertMessage],
  );

  const sendTypingStart = useCallback(() => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ event: "typing.start", data: {} }));
    }
  }, []);

  const sendTypingStop = useCallback(() => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ event: "typing.stop", data: {} }));
    }
  }, []);

  const sendRead = useCallback(async () => {
    if (!conversationId) return;
    const socket = socketRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ event: "message.read", data: {} }));
      return;
    }
    await markConversationRead(conversationId);
  }, [conversationId]);

  return { sendChatMessage, sendTypingStart, sendTypingStop, sendRead };
}
