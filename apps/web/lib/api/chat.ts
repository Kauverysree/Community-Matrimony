import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

import { ensureFreshAccessToken } from "@/lib/api/client";
import { CHAT_API_URL, CHAT_WS_URL } from "@/lib/api/endpoints";
import { useAuthStore } from "@/lib/stores/auth-store";

export { CHAT_WS_URL };

// Same lightweight pattern as revenueApiClient (see lib/api/client.ts): a
// bearer token on every request. Unlike apiClient it never redirects on a
// dead session (a 401 here just means the chat panel shows its own "please
// sign in again" state) - but it does retry once through the shared
// refresh-token flow first, since most 401s hit here are just an expired
// access token mid-session, not an actually-dead one.
export const chatApiClient = axios.create({ baseURL: CHAT_API_URL, headers: { "Content-Type": "application/json" } });
chatApiClient.interceptors.request.use((config) => {
  const { accessToken } = useAuthStore.getState();
  if (accessToken) {
    config.headers.set("Authorization", `Bearer ${accessToken}`);
  }
  return config;
});

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

chatApiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetriableRequestConfig | undefined;
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const newAccessToken = await ensureFreshAccessToken();
        originalRequest.headers.set("Authorization", `Bearer ${newAccessToken}`);
        return chatApiClient(originalRequest);
      } catch {
        return Promise.reject(error);
      }
    }
    return Promise.reject(error);
  },
);

export type MessageStatus = "sent" | "delivered" | "read";

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  message_type: string;
  content: string;
  status: MessageStatus;
  created_at: string;
  updated_at: string;
  client_message_id?: string | null;
}

export interface ChatConversation {
  id: string;
  status: string;
  created_at: string;
  updated_at: string;
  participant_user_ids: string[];
}

export interface ChatConversationListItem {
  id: string;
  status: string;
  created_at: string;
  updated_at: string;
  other_user_id: string;
  last_message: ChatMessage | null;
  unread_count: number;
}

export interface MessagePage {
  messages: ChatMessage[];
  has_more: boolean;
}

export async function listConversations(): Promise<ChatConversationListItem[]> {
  const { data } = await chatApiClient.get<ChatConversationListItem[]>("/conversations");
  return data;
}

export async function createConversation(recipientUserId: string): Promise<ChatConversation> {
  const { data } = await chatApiClient.post<ChatConversation>("/conversations", { recipient_user_id: recipientUserId });
  return data;
}

export async function getConversation(conversationId: string): Promise<ChatConversation> {
  const { data } = await chatApiClient.get<ChatConversation>(`/conversations/${conversationId}`);
  return data;
}

export async function listMessages(
  conversationId: string,
  params: { limit?: number; before?: string } = {},
): Promise<MessagePage> {
  const { data } = await chatApiClient.get<MessagePage>(`/conversations/${conversationId}/messages`, { params });
  return data;
}

export async function sendMessageRest(
  conversationId: string,
  content: string,
  clientMessageId?: string,
): Promise<ChatMessage> {
  const { data } = await chatApiClient.post<ChatMessage>(`/conversations/${conversationId}/messages`, {
    content,
    client_message_id: clientMessageId,
  });
  return data;
}

export async function markConversationRead(conversationId: string): Promise<void> {
  await chatApiClient.post(`/conversations/${conversationId}/read`);
}
