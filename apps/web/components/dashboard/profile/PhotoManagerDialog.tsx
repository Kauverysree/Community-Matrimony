"use client";

import * as React from "react";
import { toast } from "sonner";
import { Camera, History, Loader2, ShieldAlert, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SmartImage } from "@/components/media/SmartImage";
import { VerificationPhotoCapture } from "@/components/media/VerificationPhotoCapture";
import { extractApiErrorMessage } from "@/lib/api/client";
import type { UploadResult } from "@/lib/api/media";
import { getMySelfieHistory, removeMySelfie, type ApiProfile, type SelfieHistoryItem } from "@/lib/api/profiles";

type View = "current" | "capture" | "history";

export function selfieStatusLabel(profile: ApiProfile): string {
  if (!profile.selfie_url) return "Not submitted";
  if (profile.selfie_status === "approved") return "Verified";
  if (profile.selfie_status === "rejected") return "Rejected";
  return "Awaiting approval";
}

/**
 * The member's verification photo: view it, capture a new one, remove it, or
 * look through past captures. A new capture goes back to admin approval.
 */
export function PhotoManagerDialog({
  open,
  profile,
  onClose,
  onSaved,
}: {
  open: boolean;
  profile: ApiProfile;
  onClose: () => void;
  onSaved: (profile: ApiProfile) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="border-member-line bg-white" onClose={onClose}>
        {open && <PhotoManager profile={profile} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function PhotoManager({ profile, onClose, onSaved }: { profile: ApiProfile; onClose: () => void; onSaved: (profile: ApiProfile) => void }) {
  const [view, setView] = React.useState<View>(profile.selfie_url ? "current" : "capture");
  const [removing, setRemoving] = React.useState(false);
  const [history, setHistory] = React.useState<SelfieHistoryItem[] | null>(null);
  const [historyError, setHistoryError] = React.useState<string | null>(null);

  const handleUploaded = (result: UploadResult) => {
    if (result.profile) onSaved(result.profile);
    toast.success("Photo submitted. It shows as pending until an admin approves it.");
    onClose();
  };

  const handleRemove = async () => {
    if (!window.confirm("Remove your current photo? Past captures stay available in your photo history.")) return;
    setRemoving(true);
    try {
      onSaved(await removeMySelfie());
      toast.success("Photo removed");
      setView("capture");
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not remove your photo"));
    } finally {
      setRemoving(false);
    }
  };

  const openHistory = async () => {
    setView("history");
    setHistory(null);
    setHistoryError(null);
    try {
      setHistory(await getMySelfieHistory());
    } catch (error) {
      setHistoryError(extractApiErrorMessage(error, "Could not load your photo history"));
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-heading text-[22px] font-semibold text-wed-mulberry">
          {view === "history" ? "Photo History" : "Your Verification Photo"}
        </DialogTitle>
        <DialogDescription className="text-member-muted">
          {view === "history"
            ? "Every photo you have captured, most recent first. Tap one to view it in HD."
            : "Take a live selfie or upload a photo. A new photo goes to admin approval and shows as pending until reviewed."}
        </DialogDescription>
      </DialogHeader>

      {view === "capture" && (
        <div className="flex justify-center">
          <VerificationPhotoCapture
            purpose="selfie"
            onUploaded={handleUploaded}
            onCancel={profile.selfie_url ? () => setView("current") : undefined}
          />
        </div>
      )}

      {view === "current" && (
        <div className="flex flex-col items-center gap-4 text-center">
          {profile.selfie_url ? (
            <SmartImage src={profile.selfie_url} alt="Your verification photo" sizes="208px" className="h-52 w-52 rounded-2xl border border-member-line" priority />
          ) : (
            <div className="flex h-52 w-52 items-center justify-center rounded-2xl border border-dashed border-member-line text-xs text-member-muted">
              No photo on file
            </div>
          )}
          <Badge variant={!profile.selfie_url ? "outline" : profile.selfie_status === "approved" ? "success" : profile.selfie_status === "rejected" ? "danger" : "warning"}>
            {selfieStatusLabel(profile)}
          </Badge>
          {profile.selfie_url && profile.selfie_status === "rejected" && profile.selfie_rejection_reason && (
            <p className="flex max-w-sm items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-left text-xs text-rose-700">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <span className="font-semibold">Reason: </span>
                {profile.selfie_rejection_reason}
              </span>
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => setView("capture")}>
              <Camera className="h-4 w-4" /> {profile.selfie_url ? "Capture New Photo" : "Capture Photo"}
            </Button>
            <Button variant="outline" onClick={openHistory}>
              <History className="h-4 w-4" /> Photo History
            </Button>
            {profile.selfie_url && (
              <Button variant="outline" className="text-wed-raspberry" onClick={handleRemove} disabled={removing}>
                <Trash2 className="h-4 w-4" /> {removing ? "Removing…" : "Remove Photo"}
              </Button>
            )}
          </div>
        </div>
      )}

      {view === "history" && (
        <div className="flex flex-col gap-4">
          {historyError ? (
            <p className="py-6 text-center text-sm text-wed-raspberry">{historyError}</p>
          ) : history === null ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-member-muted" />
            </div>
          ) : history.length === 0 ? (
            <p className="py-8 text-center text-sm text-member-muted">No photos captured yet.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {history.map((item) => (
                <div key={item.url} title={new Date(item.captured_at).toLocaleString()}>
                  <SmartImage
                    src={item.url}
                    alt={`Captured ${new Date(item.captured_at).toLocaleString()}`}
                    sizes="120px"
                    className="aspect-square rounded-md border border-member-line"
                  />
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-center">
            <Button variant="outline" onClick={() => setView(profile.selfie_url ? "current" : "capture")}>
              Back
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
