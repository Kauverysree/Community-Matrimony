"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, MessageCircle, Search, WifiOff } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { MessageBubble } from "@/components/dashboard/chat/MessageBubble";
import { TypingIndicator } from "@/components/dashboard/chat/TypingIndicator";
import { MessageInput } from "@/components/dashboard/chat/MessageInput";
import { NewChatSearchResults } from "@/components/dashboard/chat/NewChatSearchResults";
import {
  createConversation,
  listConversations,
  listMessages,
  type ChatConversationListItem,
  type ChatMessage,
} from "@/lib/api/chat";
import { extractApiErrorMessage } from "@/lib/api/client";
import { browseSearchProfiles, resolveProfilesByUserIds, type ProfileBrowseSearchResult } from "@/lib/api/profiles";
import { useChatSocket } from "@/lib/hooks/useChatSocket";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useChatStore } from "@/lib/stores/chat-store";

// A literal `?? []` fallback inside a Zustand selector allocates a NEW
// array every render, which breaks useSyncExternalStore's snapshot-caching
// (React sees a "changed" reference every time and re-renders forever -
// "Maximum update depth exceeded"). One stable, module-level reference
// fixes it since it's the same object across every render.
const EMPTY_MESSAGES: ChatMessage[] = [];

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function ConversationList({
  conversations,
  nameByUserId,
  selected,
  onlineByUser,
  onSelect,
}: {
  conversations: ChatConversationListItem[];
  nameByUserId: Record<string, string>;
  selected: string | null;
  onlineByUser: Record<string, boolean>;
  onSelect: (id: string) => void;
}) {
  if (conversations.length === 0) {
    return (
      <EmptyState
        icon={MessageCircle}
        title="No conversations yet"
        description="Search for a member above to start chatting."
      />
    );
  }
  return (
    <Card className="divide-y divide-wed-rose/15 border-wed-rose/30 p-0">
      {conversations.map((c) => {
        const name = nameByUserId[c.other_user_id] ?? "Member";
        return (
          <button
            key={c.id}
            onClick={() => onSelect(c.id)}
            className={`flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-wed-blush/60 ${selected === c.id ? "bg-wed-blush" : ""}`}
          >
            <div className="relative shrink-0">
              <Avatar alt={name} size={40} />
              {onlineByUser[c.other_user_id] && (
                <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-wed-brown">{name}</p>
              <p className="truncate text-xs text-zinc-500">{c.last_message?.content ?? "Say hello"}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-xs text-zinc-400">{timeAgo(c.updated_at)}</span>
              {c.unread_count > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-wed-flamingo px-1 text-xs font-semibold text-white">
                  {c.unread_count}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </Card>
  );
}

function ConnectionBadge() {
  const status = useChatStore((s) => s.wsStatus);
  if (status === "open") return null;
  const label =
    status === "connecting" ? "Connecting…" : status === "reconnecting" ? "Reconnecting…" : status === "failed" ? "Connection lost" : null;
  if (!label) return null;
  return (
    <span className="flex items-center gap-1 text-xs text-amber-600">
      <WifiOff className="h-3 w-3" />
      {label}
    </span>
  );
}

function ChatThread({ conversationId, onBack }: { conversationId: string; onBack: () => void }) {
  const currentUserId = useAuthStore((s) => s.user?.id);
  const conversation = useChatStore((s) => s.conversations.find((c) => c.id === conversationId));
  const messages = useChatStore((s) => s.messagesByConversation[conversationId] ?? EMPTY_MESSAGES);
  const isTyping = useChatStore((s) => s.typingByConversation[conversationId] ?? false);
  const otherUserId = conversation?.other_user_id ?? "";
  const isOnline = useChatStore((s) => (otherUserId ? s.onlineByUser[otherUserId] : false));
  const name = useChatStore((s) => (otherUserId ? (s.nameByUserId[otherUserId] ?? "Member") : "Member"));
  const setMessages = useChatStore((s) => s.setMessages);
  const markConversationRead = useChatStore((s) => s.markConversationRead);

  const { sendChatMessage, sendTypingStart, sendTypingStop, sendRead } = useChatSocket(conversationId);
  const scrollRef = useRef<HTMLDivElement>(null);
  const setActiveConversationId = useChatStore((s) => s.setActiveConversationId);

  // Tracks "what's currently on screen" for the push-notification dedup
  // check in lib/notifications/registerPush.ts and electronNotify.ts - a
  // message that arrives for the conversation the user is already looking
  // at shouldn't also pop an OS notification on top of it.
  useEffect(() => {
    setActiveConversationId(conversationId);
    return () => setActiveConversationId(null);
  }, [conversationId, setActiveConversationId]);

  useEffect(() => {
    let cancelled = false;
    listMessages(conversationId, { limit: 50 }).then((page) => {
      if (!cancelled) setMessages(conversationId, page.messages, page.has_more);
    });
    return () => {
      cancelled = true;
    };
  }, [conversationId, setMessages]);

  useEffect(() => {
    if ((conversation?.unread_count ?? 0) > 0) {
      markConversationRead(conversationId);
      void sendRead();
    }
    // Only re-run when switching conversations - not on every unread_count
    // change, otherwise this would loop against its own markConversationRead call.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, isTyping]);

  if (!conversation) return null;

  return (
    <>
      <div className="flex items-center gap-3 border-b border-wed-rose/15 p-4">
        <button onClick={onBack} className="rounded-full p-1 hover:bg-wed-blush lg:hidden" aria-label="Back to conversations">
          <ArrowLeft className="h-5 w-5 text-wed-brown" />
        </button>
        <Avatar alt={name} size={36} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-wed-brown">{name}</p>
          <p className="text-xs text-emerald-600">{isOnline ? "Online" : "Offline"}</p>
        </div>
        <ConnectionBadge />
      </div>

      <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-4">
        {messages.length === 0 ? (
          <EmptyState icon={MessageCircle} title="Say hello" description="No messages yet - start the conversation." />
        ) : (
          messages.map((m) => <MessageBubble key={m.id} message={m} isOwn={m.sender_id === currentUserId} />)
        )}
        {isTyping && <TypingIndicator />}
      </div>

      <MessageInput onSend={sendChatMessage} onTypingStart={sendTypingStart} onTypingStop={sendTypingStop} />
    </>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<Card className="border-wed-rose/30 p-8 text-center text-sm text-zinc-500">Loading conversations…</Card>}>
      <MessagesPageInner />
    </Suspense>
  );
}

function MessagesPageInner() {
  const conversations = useChatStore((s) => s.conversations);
  const onlineByUser = useChatStore((s) => s.onlineByUser);
  const nameByUserId = useChatStore((s) => s.nameByUserId);
  const setConversations = useChatStore((s) => s.setConversations);
  const setNames = useChatStore((s) => s.setNames);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [selected, setSelected] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ProfileBrowseSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const openedWith = useRef<string | null>(null);

  // Deep link from a notification click (see
  // lib/notifications/navigation.ts, public/push-sw.js) -
  // opens straight into the target conversation, then strips the query
  // param so a later refresh/back-navigation doesn't re-trigger it.
  useEffect(() => {
    const conversationId = searchParams.get("conversation");
    if (conversationId) {
      setSelected(conversationId);
      router.replace("/dashboard/messages");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const refreshConversations = useCallback(async () => {
    try {
      const data = await listConversations();
      setConversations(data);
      const unresolved = [...new Set(data.map((c) => c.other_user_id))].filter((id) => !nameByUserId[id]);
      if (unresolved.length > 0) {
        const resolved = await resolveProfilesByUserIds(unresolved);
        setNames(resolved.filter((p) => p.user_id).map((p) => ({ userId: p.user_id as string, name: p.name })));
      }
    } finally {
      setLoaded(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setConversations, setNames]);

  useEffect(() => {
    void refreshConversations();
  }, [refreshConversations]);

  // "Message" links (profile page, search, interests) pass ?with=<user_id>:
  // open the existing conversation with that member, or start one.
  useEffect(() => {
    const withUserId = searchParams.get("with");
    if (!withUserId || openedWith.current === withUserId) return;
    openedWith.current = withUserId;
    // Stripping the param re-runs this effect with no `with`, so the async
    // work below is deliberately not cancelled by the cleanup.
    router.replace("/dashboard/messages");
    (async () => {
      try {
        const existing = (await listConversations()).find((c) => c.other_user_id === withUserId);
        const conversation = existing ?? (await createConversation(withUserId));
        await refreshConversations();
        setSelected(conversation.id);
      } catch (err) {
        toast.error(extractApiErrorMessage(err, "Could not open this conversation"));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Debounced "search people to start a new chat with" - separate from the
  // instant client-side filter of existing conversations below.
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    const handle = setTimeout(() => {
      setSearching(true);
      browseSearchProfiles(trimmed)
        .then(setSearchResults)
        .finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(handle);
  }, [query]);

  const isSearchingPeople = query.trim().length >= 2;

  const filteredConversations = query.trim()
    ? conversations.filter((c) => (nameByUserId[c.other_user_id] ?? "").toLowerCase().includes(query.trim().toLowerCase()))
    : conversations;

  async function handleStartChat(result: ProfileBrowseSearchResult) {
    if (!result.user_id) return;
    const existing = conversations.find((c) => c.other_user_id === result.user_id);
    if (existing) {
      setSelected(existing.id);
    } else {
      const conversation = await createConversation(result.user_id);
      setNames([{ userId: result.user_id, name: result.name }]);
      await refreshConversations();
      setSelected(conversation.id);
    }
    setQuery("");
  }

  return (
    <>
      <ModuleHeader icon={MessageCircle} title="Messages" description="Search for a member by name to start chatting." />

      {!loaded ? (
        <Card className="border-wed-rose/30 p-8 text-center text-sm text-zinc-500">Loading conversations…</Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
          <div className={selected ? "hidden flex-col gap-3 lg:flex" : "flex flex-col gap-3"}>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <Input
                placeholder="Search by name…"
                className="pl-9"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            {isSearchingPeople ? (
              <NewChatSearchResults results={searchResults} loading={searching} onSelect={handleStartChat} />
            ) : (
              <ConversationList
                conversations={filteredConversations}
                nameByUserId={nameByUserId}
                selected={selected}
                onlineByUser={onlineByUser}
                onSelect={setSelected}
              />
            )}
          </div>

          <Card className={`h-[calc(100dvh-12rem)] min-h-[420px] max-h-[720px] flex-col overflow-hidden border-wed-rose/30 ${selected ? "flex" : "hidden lg:flex"}`}>
            {selected ? (
              <ChatThread conversationId={selected} onBack={() => setSelected(null)} />
            ) : (
              <EmptyState icon={MessageCircle} title="Select a conversation" description="Choose a conversation, or search above to start a new one." />
            )}
          </Card>
        </div>
      )}
    </>
  );
}
