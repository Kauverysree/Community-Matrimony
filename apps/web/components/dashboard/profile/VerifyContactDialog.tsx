"use client";

import * as React from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { sendVerificationOtp, verifyOtp, type VerificationPurpose } from "@/lib/api/auth";
import { extractApiErrorMessage } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface VerifyContactDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  purpose: VerificationPurpose;
  /** The address / number the code is going to, shown to the member. */
  destination: string | null;
  onVerified: () => void;
}

/**
 * Email / mobile verification: requests a one-time code for the signed-in
 * account (POST /auth/otp/send), then verifies it (POST /auth/otp/verify).
 * Drives the "Email" / "Phone" chips on /dashboard/my-profile. Mount it
 * only while open (the caller renders it conditionally) so every opening
 * starts from a fresh "send" step.
 */
export function VerifyContactDialog({ open, onOpenChange, userId, purpose, destination, onVerified }: VerifyContactDialogProps) {
  const [step, setStep] = React.useState<"send" | "code">("send");
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const label = purpose === "email_verification" ? "email address" : "mobile number";

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const { message } = await sendVerificationOtp(userId, purpose);
      setNotice(message);
      setStep("code");
    } catch (err) {
      setError(extractApiErrorMessage(err, `Could not send a code to your ${label}`));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^[0-9]{4,8}$/.test(code.trim())) {
      setError("Enter the numeric code we sent you");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await verifyOtp(userId, purpose, code.trim());
      toast.success(`Your ${label} is verified`);
      onVerified();
      onOpenChange(false);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Invalid or expired code"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-wed-flamingo" /> Verify your {label}
          </DialogTitle>
          <DialogDescription>
            {destination
              ? `We'll send a one-time code to ${destination}.`
              : `Add your ${label} to your profile first, then come back to verify it.`}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}
        {notice && step === "code" && (
          <div role="status" className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
            {notice}
          </div>
        )}

        {step === "send" ? (
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={send} disabled={busy || !destination}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Send code
            </Button>
          </div>
        ) : (
          <form onSubmit={verify} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-zinc-600">Verification code</span>
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoFocus
              />
            </label>
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={send} disabled={busy} className="text-xs font-medium text-wed-flamingo hover:underline">
                Resend code
              </button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />} Verify
                </Button>
              </div>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
