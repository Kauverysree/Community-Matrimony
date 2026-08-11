"use client";

import { useState } from "react";
import { Archive, Inbox, MailOpen, MessageCircle, Send } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { ComingSoon } from "@/components/dashboard/ComingSoon";
import { MOCK_MESSAGES, type MessageEntry } from "@/lib/demo/dashboard-mock";
import { ARCHIVED_MESSAGES } from "@/lib/demo/matrimony-mock";

function ConversationList({ messages, onSelect, selected }: { messages: MessageEntry[]; onSelect: (id: string) => void; selected: string | null }) {
  if (messages.length === 0) {
    return <EmptyState icon={Inbox} title="No conversations" description="Your inbox is empty for now." />;
  }
  return (
    <Card className="divide-y divide-wed-rose/15 border-wed-rose/30 p-0">
      {messages.map((m) => (
        <button
          key={m.id}
          onClick={() => onSelect(m.id)}
          className={`flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-wed-blush/60 ${selected === m.id ? "bg-wed-blush" : ""}`}
        >
          <div className="relative shrink-0">
            <Avatar alt={m.name} size={40} />
            {m.online && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-wed-brown">{m.name}</p>
            <p className="truncate text-xs text-zinc-500">{m.snippet}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="text-xs text-zinc-400">{m.timeAgo}</span>
            {m.unread > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-wed-flamingo px-1 text-xs font-semibold text-white">{m.unread}</span>
            )}
          </div>
        </button>
      ))}
    </Card>
  );
}

export default function MessagesPage() {
  const [selected, setSelected] = useState<string | null>(MOCK_MESSAGES[0]?.id ?? null);
  const activeThread = MOCK_MESSAGES.find((m) => m.id === selected);
  const unreadCount = MOCK_MESSAGES.reduce((sum, m) => sum + m.unread, 0);

  return (
    <>
      <ModuleHeader icon={MessageCircle} title="Messages" description="Chat with your matches and manage every conversation from one inbox." />

      <StatTileRow>
        <StatTile icon={Inbox} label="Inbox" value={MOCK_MESSAGES.length} />
        <StatTile icon={MailOpen} label="Unread" value={unreadCount} />
        <StatTile icon={Send} label="Active Chats" value={MOCK_MESSAGES.filter((m) => m.online).length} />
        <StatTile icon={Archive} label="Archived" value={ARCHIVED_MESSAGES.length} />
      </StatTileRow>

      <Tabs defaultValue="inbox">
        <TabsList>
          <TabsTrigger value="inbox">Inbox</TabsTrigger>
          <TabsTrigger value="chat">Chat Conversations</TabsTrigger>
          <TabsTrigger value="unread">Unread</TabsTrigger>
          <TabsTrigger value="archived">Archived</TabsTrigger>
        </TabsList>

        <TabsContent value="inbox">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
            <ConversationList messages={MOCK_MESSAGES} onSelect={setSelected} selected={selected} />
            <Card className="hidden flex-col border-wed-rose/30 lg:flex">
              {activeThread ? (
                <>
                  <div className="flex items-center gap-3 border-b border-wed-rose/15 p-4">
                    <Avatar alt={activeThread.name} size={36} />
                    <div>
                      <p className="text-sm font-medium text-wed-brown">{activeThread.name}</p>
                      <p className="text-xs text-emerald-600">{activeThread.online ? "Online" : "Offline"}</p>
                    </div>
                  </div>
                  <CardContent className="flex flex-1 flex-col justify-end gap-2 p-4">
                    <div className="max-w-[75%] self-start rounded-2xl rounded-bl-sm bg-wed-blush px-3 py-2 text-sm text-wed-brown">
                      {activeThread.snippet}
                    </div>
                  </CardContent>
                  <div className="flex items-center gap-2 border-t border-wed-rose/15 p-3">
                    <Input placeholder="Type a message…" className="flex-1" />
                    <ComingSoon triggerClassName="inline-flex h-9 items-center justify-center rounded-full bg-wed-flamingo px-4 text-sm font-semibold text-white hover:bg-wed-raspberry">
                      Send
                    </ComingSoon>
                  </div>
                </>
              ) : (
                <EmptyState icon={MessageCircle} title="Select a conversation" description="Choose a conversation from the list to view it here." />
              )}
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="chat">
          <ConversationList messages={MOCK_MESSAGES} onSelect={setSelected} selected={selected} />
        </TabsContent>

        <TabsContent value="unread">
          <ConversationList messages={MOCK_MESSAGES.filter((m) => m.unread > 0)} onSelect={setSelected} selected={selected} />
        </TabsContent>

        <TabsContent value="archived">
          {ARCHIVED_MESSAGES.length === 0 ? (
            <EmptyState icon={Archive} title="Nothing archived" description="Archived conversations will show up here." />
          ) : (
            <div className="flex flex-col gap-3">
              {ARCHIVED_MESSAGES.map((a) => (
                <Card key={a.id} className="flex items-center justify-between border-wed-rose/30 p-4">
                  <div>
                    <p className="text-sm font-medium text-wed-brown">{a.name}</p>
                    <p className="text-xs text-zinc-500">{a.snippet}</p>
                  </div>
                  <span className="text-xs text-zinc-400">{a.archivedOn}</span>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}
