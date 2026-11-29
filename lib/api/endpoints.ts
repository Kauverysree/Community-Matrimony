// The backend is one process with every module mounted under its own prefix
// (backend/app/main.py): <API>/auth/api/v1, <API>/chat/ws/..., and so on.
// NEXT_PUBLIC_API_URL is its origin; every module URL is derived from it.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");

export function moduleApiUrl(module: string): string {
  return `${API_URL}/${module}/api/v1`;
}

export const AUTH_API_URL = moduleApiUrl("auth");
export const REVENUE_API_URL = moduleApiUrl("revenue");
export const HOROSCOPE_API_URL = moduleApiUrl("horoscope");
export const CHAT_API_URL = moduleApiUrl("chat");
export const NOTIFICATIONS_API_URL = moduleApiUrl("notifications");
// Same host, ws/wss scheme; the socket path (/ws/chat/<id>) is appended by
// lib/hooks/useChatSocket.ts.
export const CHAT_WS_URL = `${API_URL.replace(/^http/, "ws")}/chat`;
