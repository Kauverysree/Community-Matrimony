import { Check, CheckCheck } from "lucide-react";

import type { ChatMessage } from "@/lib/api/chat";
import { cn } from "@/lib/utils";

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function MessageBubble({ message, isOwn }: { message: ChatMessage; isOwn: boolean }) {
  return (
    <div className={cn("flex", isOwn ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "flex max-w-[75%] flex-col gap-1 rounded-2xl px-3 py-2 text-sm",
          isOwn
            ? "rounded-br-sm bg-wed-flamingo text-white"
            : "rounded-bl-sm bg-wed-blush text-wed-brown",
        )}
      >
        {/* Rendered as plain text (React escapes by default) - never
            dangerouslySetInnerHTML, so a message can never inject markup. */}
        <span className="whitespace-pre-wrap break-words">{message.content}</span>
        <span className={cn("flex items-center gap-1 self-end text-[10px]", isOwn ? "text-white/75" : "text-zinc-500")}>
          {formatTime(message.created_at)}
          {isOwn && <ReadReceiptIcon status={message.status} />}
        </span>
      </div>
    </div>
  );
}

function ReadReceiptIcon({ status }: { status: ChatMessage["status"] }) {
  if (status === "read") return <CheckCheck className="h-3 w-3 text-sky-200" />;
  if (status === "delivered") return <CheckCheck className="h-3 w-3" />;
  return <Check className="h-3 w-3" />;
}
