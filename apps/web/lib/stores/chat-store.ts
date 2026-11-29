import { create } from "zustand";

import type { ChatConversationListItem, ChatMessage } from "@/lib/api/chat";

export type WsConnectionStatus = "connecting" | "open" | "reconnecting" | "closed" | "failed";

interface ChatState {
  conversations: ChatConversationListItem[];
  activeConversationId: string | null;
  messagesByConversation: Record<string, ChatMessage[]>;
  hasMoreByConversation: Record<string, boolean>;
  typingByConversation: Record<string, boolean>;
  onlineByUser: Record<string, boolean>;
  nameByUserId: Record<string, string>;
  wsStatus: WsConnectionStatus;

  setConversations: (conversations: ChatConversationListItem[]) => void;
  setActiveConversationId: (id: string | null) => void;
  setMessages: (conversationId: string, messages: ChatMessage[], hasMore: boolean) => void;
  prependMessages: (conversationId: string, messages: ChatMessage[], hasMore: boolean) => void;
  /** Appends unless a message with the same client_message_id already exists
   * (own optimistic send acked back over the same socket) or the same
   * server id already exists (delivered twice - reconnect replay, relay
   * redelivery) - the core WS-reconnection duplicate guard (plan section 13). */
  upsertMessage: (conversationId: string, message: ChatMessage) => void;
  updateMessageStatus: (conversationId: string, messageId: string, status: ChatMessage["status"]) => void;
  markConversationRead: (conversationId: string) => void;
  markMessagesReadUpTo: (conversationId: string, upToIso: string) => void;
  setTyping: (conversationId: string, isTyping: boolean) => void;
  setOnline: (userId: string, isOnline: boolean) => void;
  setNames: (entries: { userId: string; name: string }[]) => void;
  setWsStatus: (status: WsConnectionStatus) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  conversations: [],
  activeConversationId: null,
  messagesByConversation: {},
  hasMoreByConversation: {},
  typingByConversation: {},
  onlineByUser: {},
  nameByUserId: {},
  wsStatus: "closed",

  setConversations: (conversations) => set({ conversations }),

  setActiveConversationId: (id) => set({ activeConversationId: id }),

  setMessages: (conversationId, messages, hasMore) =>
    set((state) => ({
      messagesByConversation: { ...state.messagesByConversation, [conversationId]: messages },
      hasMoreByConversation: { ...state.hasMoreByConversation, [conversationId]: hasMore },
    })),

  prependMessages: (conversationId, olderMessages, hasMore) =>
    set((state) => {
      const existing = state.messagesByConversation[conversationId] ?? [];
      const existingIds = new Set(existing.map((m) => m.id));
      const deduped = olderMessages.filter((m) => !existingIds.has(m.id));
      return {
        messagesByConversation: { ...state.messagesByConversation, [conversationId]: [...deduped, ...existing] },
        hasMoreByConversation: { ...state.hasMoreByConversation, [conversationId]: hasMore },
      };
    }),

  upsertMessage: (conversationId, message) =>
    set((state) => {
      const existing = state.messagesByConversation[conversationId] ?? [];
      const matchIndex = existing.findIndex(
        (m) =>
          m.id === message.id ||
          (message.client_message_id != null && m.client_message_id === message.client_message_id),
      );
      const nextMessages =
        matchIndex === -1
          ? [...existing, message]
          : existing.map((m, i) => (i === matchIndex ? { ...m, ...message } : m));

      const conversations = state.conversations.map((c) =>
        c.id === conversationId ? { ...c, last_message: message, updated_at: message.created_at } : c,
      );

      return {
        messagesByConversation: { ...state.messagesByConversation, [conversationId]: nextMessages },
        conversations,
      };
    }),

  updateMessageStatus: (conversationId, messageId, status) =>
    set((state) => {
      const existing = state.messagesByConversation[conversationId];
      if (!existing) return state;
      return {
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: existing.map((m) => (m.id === messageId ? { ...m, status } : m)),
        },
      };
    }),

  markConversationRead: (conversationId) =>
    set((state) => ({
      conversations: state.conversations.map((c) => (c.id === conversationId ? { ...c, unread_count: 0 } : c)),
      messagesByConversation: {
        ...state.messagesByConversation,
        [conversationId]: (state.messagesByConversation[conversationId] ?? []).map((m) => ({
          ...m,
          status: m.status === "sent" || m.status === "delivered" ? "read" : m.status,
        })),
      },
    })),

  markMessagesReadUpTo: (conversationId, upToIso) =>
    set((state) => {
      const existing = state.messagesByConversation[conversationId];
      if (!existing) return state;
      return {
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: existing.map((m) =>
            m.status !== "read" && m.created_at <= upToIso ? { ...m, status: "read" as const } : m,
          ),
        },
      };
    }),

  setTyping: (conversationId, isTyping) =>
    set((state) => ({ typingByConversation: { ...state.typingByConversation, [conversationId]: isTyping } })),

  setOnline: (userId, isOnline) => set((state) => ({ onlineByUser: { ...state.onlineByUser, [userId]: isOnline } })),

  setNames: (entries) =>
    set((state) => {
      const nameByUserId = { ...state.nameByUserId };
      for (const { userId, name } of entries) nameByUserId[userId] = name;
      return { nameByUserId };
    }),

  setWsStatus: (status) => set({ wsStatus: status }),
}));

export function selectUnreadTotal(state: ChatState): number {
  return state.conversations.reduce((sum, c) => sum + c.unread_count, 0);
}
