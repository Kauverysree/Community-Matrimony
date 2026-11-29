"use client";

import * as React from "react";
import { Heart, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { extractApiErrorMessage } from "@/lib/api/client";
import { getDefaultInterestMessage, sendInterest, type Interest } from "@/lib/api/profiles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const FALLBACK_MAX_LENGTH = 500;

// The default text lives only on the server (GET /interests/default-message);
// fetched once per page load and shared by every dialog instance.
let defaultMessagePromise: ReturnType<typeof getDefaultInterestMessage> | null = null;
function loadDefaultMessage() {
  defaultMessagePromise ??= getDefaultInterestMessage().catch((err) => {
    defaultMessagePromise = null;
    throw err;
  });
  return defaultMessagePromise;
}

/** Test hook - forget the cached default message. */
export function resetDefaultMessageCache() {
  defaultMessagePromise = null;
}

export interface InterestRecipient {
  id: string;
  name: string;
}

export function SendInterestDialog({
  recipient,
  open,
  onOpenChange,
  onSent,
}: {
  recipient: InterestRecipient | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSent?: (interest: Interest) => void;
}) {
  const [sending, setSending] = React.useState(false);
  const close = () => {
    if (!sending) onOpenChange(false);
  };
  // Dialog only renders its children while open, so the form below mounts
  // fresh (re-filled with the default message) every time it opens.
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent onClose={close} className="relative border-wed-rose/30 bg-white">
        {recipient && (
          <SendInterestForm
            key={recipient.id}
            recipient={recipient}
            sending={sending}
            setSending={setSending}
            onCancel={close}
            onSent={(interest) => {
              onSent?.(interest);
              onOpenChange(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SendInterestForm({
  recipient,
  sending,
  setSending,
  onCancel,
  onSent,
}: {
  recipient: InterestRecipient;
  sending: boolean;
  setSending: (sending: boolean) => void;
  onCancel: () => void;
  onSent: (interest: Interest) => void;
}) {
  const [message, setMessage] = React.useState("");
  const [maxLength, setMaxLength] = React.useState(FALLBACK_MAX_LENGTH);
  const [loadingDefault, setLoadingDefault] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    loadDefaultMessage()
      .then((d) => {
        if (cancelled) return;
        setMessage(d.message);
        setMaxLength(d.max_length);
      })
      // Sending with an empty message still stores the server default.
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoadingDefault(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      const interest = await sendInterest(recipient.id, message.trim() || null);
      toast.success(`Interest sent to ${recipient.name}`);
      onSent(interest);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Could not send the interest"));
    } finally {
      setSending(false);
    }
  };

  const over = message.length > maxLength;

  return (
    <form onSubmit={submit}>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-wed-mulberry">
          <Heart className="h-5 w-5 text-wed-flamingo" /> Send Interest
        </DialogTitle>
        <DialogDescription>
          To <span className="font-semibold text-wed-mulberry">{recipient.name}</span> - add a personal note or keep the suggested message.
        </DialogDescription>
      </DialogHeader>

      <Label htmlFor="interest-message" className="mb-1.5 block text-xs text-zinc-600">
        Your message
      </Label>
      <Textarea
        id="interest-message"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        maxLength={maxLength}
        rows={5}
        disabled={loadingDefault || sending}
        placeholder={loadingDefault ? "Loading…" : "Write a short note (optional)"}
      />
      <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
        <span className="text-zinc-400">Leave it empty to send the default message.</span>
        <span data-testid="interest-message-counter" className={over ? "font-semibold text-rose-600" : "text-zinc-400"}>
          {message.length}/{maxLength}
        </span>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </p>
      )}

      <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
        <Button type="button" variant="outline" onClick={onCancel} disabled={sending} className="w-full sm:w-auto">
          Cancel
        </Button>
        <Button type="submit" disabled={sending || loadingDefault || over} className="w-full sm:w-auto">
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Heart className="h-4 w-4" />}
          {sending ? "Sending…" : "Send Interest"}
        </Button>
      </DialogFooter>
    </form>
  );
}
