import axios from "axios";

import { apiClient } from "@/lib/api/client";
import type { ApiProfile, ProfilePhoto } from "@/lib/api/profiles";
import { compressImage } from "@/lib/media/compress";

/**
 * Direct-to-S3 uploads (auth-service app/api/v1/media.py):
 *   1. POST /media/uploads            -> presigned POST form for a staging key
 *   2. POST <form url>                -> the file goes straight to S3
 *   3. POST /media/uploads/{id}/complete -> server validates, makes sm/md/lg,
 *                                           attaches it to the profile
 * In local dev (no AWS keys) step 2 targets auth-service instead; this code
 * doesn't care which.
 */

export type MediaPurpose = "selfie" | "gallery_photo" | "profile_picture" | "horoscope";

export interface UploadIntent {
  upload_id: string;
  method: "POST";
  url: string;
  fields: Record<string, string>;
  max_bytes: number;
  expires_in: number;
  storage: "s3" | "local";
}

export interface MediaAssetInfo {
  id: string;
  purpose: MediaPurpose;
  status: string;
  mime_type: string | null;
  width: number | null;
  height: number | null;
  bytes_total: number | null;
  url: string | null;
}

export interface UploadResult {
  asset: MediaAssetInfo;
  profile: ApiProfile | null;
  photo: ProfilePhoto | null;
}

export type UploadStage = "compressing" | "uploading" | "processing" | "done";

export interface UploadProgress {
  stage: UploadStage;
  /** 0–100 across the whole flow (compress ~10%, upload ~80%, process ~10%). */
  percent: number;
  originalBytes?: number;
  uploadBytes?: number;
}

export class MediaUploadError extends Error {
  constructor(message: string, readonly retriable = false) {
    super(message);
    this.name = "MediaUploadError";
  }
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export async function createUploadIntent(body: {
  purpose: MediaPurpose;
  content_type: string;
  size: number;
  profile_id?: string;
}): Promise<UploadIntent> {
  const { data } = await apiClient.post<UploadIntent>("/media/uploads", body);
  return data;
}

export async function completeUpload(uploadId: string): Promise<UploadResult> {
  const { data } = await apiClient.post<UploadResult>(`/media/uploads/${uploadId}/complete`);
  return data;
}

/** multipart POST to the presigned form with real upload progress. */
export function postToStorage(intent: UploadIntent, file: Blob, onProgress?: (fraction: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    Object.entries(intent.fields).forEach(([k, v]) => form.append(k, v));
    form.append("file", file); // S3 requires the file to be the LAST field
    const xhr = new XMLHttpRequest();
    xhr.open("POST", intent.url);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else if (xhr.status === 403 && /EntityTooLarge|content-length-range/i.test(xhr.responseText))
        reject(new MediaUploadError("The photo is too large to upload."));
      else reject(new MediaUploadError(`Upload failed (HTTP ${xhr.status}). Please try again.`, xhr.status >= 500));
    };
    xhr.onerror = () => reject(new MediaUploadError("Network error while uploading. Check your connection.", true));
    xhr.ontimeout = () => reject(new MediaUploadError("The upload timed out. Please try again.", true));
    xhr.timeout = 120_000;
    xhr.send(form);
  });
}

function apiMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const payload = error.response?.data as { error?: { message?: string }; detail?: unknown } | undefined;
    if (payload?.error?.message) return payload.error.message;
    if (!error.response) return "Could not reach the server. Check your connection and try again.";
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/**
 * Full pipeline for one file: compress (images) -> intent -> S3 -> complete.
 * Retries the storage POST once on a network/5xx failure.
 */
export async function uploadMedia(
  file: Blob,
  purpose: MediaPurpose,
  options: { profileId?: string; onProgress?: (p: UploadProgress) => void; skipCompression?: boolean } = {},
): Promise<UploadResult> {
  const { onProgress, profileId } = options;
  let body: Blob = file;
  const originalBytes = file.size;

  if (!options.skipCompression && IMAGE_TYPES.includes(file.type)) {
    onProgress?.({ stage: "compressing", percent: 3, originalBytes });
    const result = await compressImage(file);
    body = result.blob;
  }
  const contentType = body.type || file.type;
  if (!contentType) throw new MediaUploadError("Unknown file type.");

  let intent: UploadIntent;
  try {
    intent = await createUploadIntent({ purpose, content_type: contentType, size: body.size, profile_id: profileId });
  } catch (error) {
    throw new MediaUploadError(apiMessage(error, "Could not start the upload."));
  }

  const report = (fraction: number) =>
    onProgress?.({ stage: "uploading", percent: 10 + Math.round(fraction * 80), originalBytes, uploadBytes: body.size });
  report(0);
  try {
    await postToStorage(intent, body, report);
  } catch (error) {
    if (error instanceof MediaUploadError && error.retriable) {
      report(0);
      await postToStorage(intent, body, report);
    } else {
      throw error;
    }
  }

  onProgress?.({ stage: "processing", percent: 92, originalBytes, uploadBytes: body.size });
  try {
    const result = await completeUpload(intent.upload_id);
    onProgress?.({ stage: "done", percent: 100, originalBytes, uploadBytes: body.size });
    return result;
  } catch (error) {
    throw new MediaUploadError(apiMessage(error, "The photo could not be processed."));
  }
}
