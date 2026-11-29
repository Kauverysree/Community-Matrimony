"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { extractApiErrorMessage } from "@/lib/api/client";

const TYPING_STOP_DELAY_MS = 2500;

/**
 * Debounces typing.start/stop so keystrokes don't hammer the WebSocket
 * (plan section 8): one typing.start when the user starts typing after being
 * idle, then typing.stop only after they've paused for TYPING_STOP_DELAY_MS
 * or actually sent/cleared the message - not on every keystroke.
 */
export function MessageInput({
  onSend,
  onTypingStart,
  onTypingStop,
  disabled,
}: {
  onSend: (content: string) => Promise<void>;
  onTypingStart: () => void;
  onTypingStop: () => void;
  disabled?: boolean;
}) {
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const isTypingRef = useRef(false);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopTyping = useCallback(() => {
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingStop();
    }
  }, [onTypingStop]);

  useEffect(() => stopTyping, [stopTyping]);

  function handleChange(next: string) {
    setValue(next);
    if (!next.trim()) {
      stopTyping();
      return;
    }
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      onTypingStart();
    }
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    stopTimerRef.current = setTimeout(stopTyping, TYPING_STOP_DELAY_MS);
  }

  async function handleSend() {
    const trimmed = value.trim();
    if (!trimmed || sending) return;
    stopTyping();
    // Cleared optimistically, but restored on failure below - so a failed
    // send never silently discards what the user typed, and a visible
    // toast (not just a stuck-looking input) tells them it didn't go out.
    setValue("");
    setSending(true);
    try {
      await onSend(trimmed);
    } catch (error) {
      setValue(trimmed);
      toast.error(extractApiErrorMessage(error, "Message could not be sent. Please try again."));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex items-center gap-2 border-t border-wed-rose/15 p-3">
      <Input
        placeholder="Type a message…"
        className="flex-1"
        value={value}
        disabled={disabled}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void handleSend();
          }
        }}
      />
      <button
        type="button"
        onClick={() => void handleSend()}
        disabled={disabled || sending || !value.trim()}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-wed-flamingo text-white transition-colors hover:bg-wed-raspberry disabled:cursor-not-allowed disabled:opacity-40"
        aria-label="Send message"
      >
        <Send className="h-4 w-4" />
      </button>
    </div>
  );
}
