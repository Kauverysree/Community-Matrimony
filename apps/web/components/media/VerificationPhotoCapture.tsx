"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, CloudUpload, Loader2, RotateCcw, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { SelfieCapture } from "@/components/verification/SelfieCapture";
import {
  type MediaPurpose,
  MediaUploadError,
  type UploadProgress,
  type UploadResult,
  uploadMedia,
} from "@/lib/api/media";
import { dataUrlToBlob, formatBytes } from "@/lib/media/compress";

const STAGE_LABEL: Record<UploadProgress["stage"], string> = {
  compressing: "Optimising photo…",
  uploading: "Uploading securely…",
  processing: "Creating HD versions…",
  done: "Uploaded",
};

/**
 * Capture (live camera or gallery) -> HD compress -> direct upload to the
 * private S3 bucket -> server processing, with a real progress bar.
 *
 * Used for the bride/groom verification selfie (purpose "selfie") and
 * reusable for any other photo purpose (gallery_photo, profile_picture).
 * `profileId` lets staff upload on behalf of a member (admin wizard).
 */
export function VerificationPhotoCapture({
  purpose = "selfie",
  profileId,
  label = "Selfie Verification",
  onUploaded,
  onCancel,
}: {
  purpose?: MediaPurpose;
  profileId?: string;
  label?: string;
  onUploaded: (result: UploadResult) => void;
  onCancel?: () => void;
}) {
  const [captureKey, setCaptureKey] = React.useState(0);
  const [pending, setPending] = React.useState<Blob | null>(null);
  const [progress, setProgress] = React.useState<UploadProgress | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  const start = React.useCallback(
    async (blob: Blob) => {
      setPending(blob);
      setError(null);
      setDone(false);
      setProgress({ stage: "uploading", percent: 5, uploadBytes: blob.size });
      try {
        // Already HD-compressed by SelfieCapture - skip a second pass.
        const result = await uploadMedia(blob, purpose, { profileId, onProgress: setProgress, skipCompression: true });
        setDone(true);
        onUploaded(result);
      } catch (err) {
        setError(err instanceof MediaUploadError || err instanceof Error ? err.message : "Upload failed. Please try again.");
        setProgress(null);
      }
    },
    [onUploaded, profileId, purpose],
  );

  const handleCapture = (dataUrl: string | null) => {
    if (!dataUrl) return;
    void start(dataUrlToBlob(dataUrl));
  };

  const retake = () => {
    setPending(null);
    setProgress(null);
    setError(null);
    setDone(false);
    setCaptureKey((k) => k + 1);
  };

  if (progress || error || done) {
    return (
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-wed-rose/30 bg-white/70 p-5 text-center shadow-sm backdrop-blur [.admin-scope_&]:border-admin-border [.admin-scope_&]:bg-admin-surface dark:bg-zinc-900/60">
        {done ? (
          <CheckCircle2 className="h-10 w-10 text-emerald-500" />
        ) : error ? (
          <AlertCircle className="h-10 w-10 text-rose-500" />
        ) : (
          <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-wed-blush [.admin-scope_&]:bg-admin-primary-light">
            <CloudUpload className="h-6 w-6 text-wed-flamingo [.admin-scope_&]:text-admin-primary" />
            <Loader2 className="absolute h-12 w-12 animate-spin text-wed-rose/60" strokeWidth={1.2} />
          </span>
        )}

        {progress && !error && (
          <div className="w-full">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-600 dark:text-zinc-300">
              <span>{STAGE_LABEL[progress.stage]}</span>
              <span>{progress.percent}%</span>
            </div>
            <Progress value={progress.percent} />
            {progress.uploadBytes ? (
              <p className="mt-2 text-[11px] text-zinc-400">
                HD photo · {formatBytes(progress.uploadBytes)}
                {process.env.NODE_ENV !== "production" && progress.originalBytes && progress.originalBytes !== progress.uploadBytes
                  ? ` (from ${formatBytes(progress.originalBytes)})`
                  : ""}
              </p>
            ) : null}
          </div>
        )}

        {done && (
          <p className="flex items-center gap-1.5 text-sm font-medium text-zinc-700 dark:text-zinc-200">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            {purpose === "selfie" ? "Submitted for verification" : "Photo uploaded"}
          </p>
        )}

        {error && <p className="text-sm text-rose-600">{error}</p>}

        {(error || done) && (
          <div className="flex flex-wrap justify-center gap-2">
            {error && pending && (
              <Button type="button" onClick={() => start(pending)}>
                <CloudUpload className="h-4 w-4" /> Retry upload
              </Button>
            )}
            <Button type="button" variant="outline" onClick={retake}>
              <RotateCcw className="h-4 w-4" /> {done ? "Take another" : "Retake"}
            </Button>
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel}>
                Close
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <SelfieCapture key={captureKey} value={null} onCapture={handleCapture} label={label} />
      <p className="max-w-sm text-center text-[11px] text-zinc-400">
        Your photo is compressed to HD and stored privately. Only admins reviewing your profile can see your verification
        photo.
      </p>
      {onCancel && (
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      )}
    </div>
  );
}
