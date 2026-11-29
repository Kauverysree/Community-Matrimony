/**
 * Client-side photo compression before upload.
 *
 * Goal: small upload, still HD. Phone photos are 3–12 MB at 4000px+; we
 * resize to a 2560px long edge (enough for a full-screen/zoom view on a
 * retina laptop) and encode WebP at high quality, stepping quality down
 * only if the result is still above the byte target. The server then makes
 * the sm/md/lg renditions from this (auth-service app/media/processing.py).
 *
 * - EXIF orientation is honoured (createImageBitmap imageOrientation
 *   "from-image" / the <img> fallback both apply it), so portraits stay
 *   upright; re-encoding through a canvas drops all EXIF/GPS metadata.
 * - Never upscales. Small or already-optimal files are sent as-is.
 * - HEIC and anything the browser can't decode is sent untouched; the
 *   server (pillow-heif) handles it.
 */

export const MAX_EDGE = 2560;
export const TARGET_BYTES = 1.5 * 1024 * 1024;
export const QUALITY_STEPS = [0.9, 0.84, 0.78, 0.7] as const;

export interface CompressResult {
  blob: Blob;
  width: number;
  height: number;
  type: string;
  originalBytes: number;
  compressed: boolean;
}

export function targetSize(width: number, height: number, maxEdge = MAX_EDGE): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Picks the first quality whose output fits the target (or the last one). */
export async function encodeWithinTarget(
  encode: (quality: number) => Promise<Blob | null>,
  targetBytes = TARGET_BYTES,
): Promise<Blob | null> {
  let last: Blob | null = null;
  for (const quality of QUALITY_STEPS) {
    const blob = await encode(quality);
    if (!blob) return last;
    last = blob;
    if (blob.size <= targetBytes) return blob;
  }
  return last;
}

type Drawable = { source: CanvasImageSource; width: number; height: number; close?: () => void };

async function decode(file: Blob): Promise<Drawable | null> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // fall through to <img>
    }
  }
  if (typeof document === "undefined") return null;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode failed"));
      el.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
}

let webpSupport: boolean | null = null;
function supportsWebpEncode(): boolean {
  if (webpSupport !== null) return webpSupport;
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    webpSupport = c.toDataURL("image/webp").startsWith("data:image/webp");
  } catch {
    webpSupport = false;
  }
  return webpSupport;
}

export async function compressImage(file: Blob, opts: { maxEdge?: number; targetBytes?: number } = {}): Promise<CompressResult> {
  const maxEdge = opts.maxEdge ?? MAX_EDGE;
  const targetBytes = opts.targetBytes ?? TARGET_BYTES;
  const passthrough = (width = 0, height = 0): CompressResult => ({
    blob: file,
    width,
    height,
    type: file.type || "application/octet-stream",
    originalBytes: file.size,
    compressed: false,
  });

  const drawable = await decode(file);
  if (!drawable) return passthrough();

  try {
    const size = targetSize(drawable.width, drawable.height, maxEdge);
    const alreadySmall =
      size.width === drawable.width && file.size <= targetBytes && ["image/jpeg", "image/webp"].includes(file.type);
    if (alreadySmall) return passthrough(drawable.width, drawable.height);

    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return passthrough(drawable.width, drawable.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(drawable.source, 0, 0, size.width, size.height);

    const type = supportsWebpEncode() ? "image/webp" : "image/jpeg";
    const blob = await encodeWithinTarget((q) => canvasToBlob(canvas, type, q), targetBytes);
    if (!blob || blob.size >= file.size) return passthrough(drawable.width, drawable.height);
    return { blob, width: size.width, height: size.height, type, originalBytes: file.size, compressed: true };
  } finally {
    drawable.close?.();
  }
}

/** Canvas capture (camera) -> HD blob with the same quality policy. */
export async function canvasToHdBlob(canvas: HTMLCanvasElement, targetBytes = TARGET_BYTES): Promise<Blob | null> {
  const type = supportsWebpEncode() ? "image/webp" : "image/jpeg";
  return encodeWithinTarget((q) => canvasToBlob(canvas, type, q), targetBytes);
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(",", 2);
  const mime = /data:([^;]+);base64/.exec(header)?.[1] ?? "application/octet-stream";
  const bytes = atob(base64);
  const buffer = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) buffer[i] = bytes.charCodeAt(i);
  return new Blob([buffer], { type: mime });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
    reader.readAsDataURL(blob);
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
