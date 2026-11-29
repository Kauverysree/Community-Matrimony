import { describe, expect, it, vi } from "vitest";

import {
  MAX_EDGE,
  QUALITY_STEPS,
  compressImage,
  dataUrlToBlob,
  encodeWithinTarget,
  formatBytes,
  targetSize,
} from "@/lib/media/compress";

describe("targetSize", () => {
  it("caps the long edge at 2560px keeping aspect ratio", () => {
    expect(targetSize(4000, 3000)).toEqual({ width: MAX_EDGE, height: 1920 });
    expect(targetSize(3024, 4032)).toEqual({ width: 1920, height: MAX_EDGE });
  });

  it("never upscales", () => {
    expect(targetSize(1200, 800)).toEqual({ width: 1200, height: 800 });
  });
});

describe("encodeWithinTarget", () => {
  it("returns the first quality that fits the byte target", async () => {
    const sizes: Record<number, number> = { 0.9: 3_000_000, 0.84: 1_400_000, 0.78: 900_000, 0.7: 600_000 };
    const encode = vi.fn(async (q: number) => new Blob([new Uint8Array(sizes[q])]));
    const blob = await encodeWithinTarget(encode, 1_500_000);
    expect(blob!.size).toBe(1_400_000);
    expect(encode).toHaveBeenCalledTimes(2);
  });

  it("falls back to the lowest quality when nothing fits", async () => {
    const encode = vi.fn(async () => new Blob([new Uint8Array(5_000_000)]));
    const blob = await encodeWithinTarget(encode, 1_000);
    expect(blob!.size).toBe(5_000_000);
    expect(encode).toHaveBeenCalledTimes(QUALITY_STEPS.length);
  });

  it("stops if the encoder fails", async () => {
    const encode = vi.fn(async () => null);
    expect(await encodeWithinTarget(encode)).toBeNull();
  });
});

describe("compressImage", () => {
  it("passes files the browser cannot decode through untouched (server handles HEIC)", async () => {
    const heic = new Blob([new Uint8Array(1234)], { type: "image/heic" });
    // jsdom has no image decoder: createImageBitmap is absent and <img> never loads.
    vi.stubGlobal("createImageBitmap", undefined);
    const OriginalImage = globalThis.Image;
    class FailingImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        setTimeout(() => this.onerror?.(), 0);
      }
    }
    vi.stubGlobal("Image", FailingImage);
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    const result = await compressImage(heic);
    expect(result.compressed).toBe(false);
    expect(result.blob).toBe(heic);
    expect(result.type).toBe("image/heic");
    vi.stubGlobal("Image", OriginalImage);
    vi.unstubAllGlobals();
  });
});

describe("helpers", () => {
  it("converts data URLs to typed blobs", async () => {
    const blob = dataUrlToBlob("data:image/webp;base64,AAECAw==");
    expect(blob.type).toBe("image/webp");
    expect(blob.size).toBe(4);
  });

  it("formats byte sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(1.5 * 1024 * 1024)).toBe("1.5 MB");
  });
});
