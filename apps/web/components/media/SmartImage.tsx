"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ImageOff, Loader2, Minus, Plus, X, ZoomIn } from "lucide-react";

import { cn } from "@/lib/utils";
import { isGatewayUrl, mediaSrcSet, mediaVariant } from "@/lib/media/url";

/**
 * Responsive photo backed by the S3 media gateway.
 *
 * - Inline: <img srcSet> with sm/md/lg so the browser downloads only the
 *   size it needs (cards get the 320px rendition, profile pages 1080px).
 * - Click (when `zoomable`): opens <Lightbox>, which shows the already-
 *   loaded small version blurred and swaps in the 2560px HD rendition as
 *   soon as it arrives. Wheel / pinch / double-tap / +– buttons zoom, drag
 *   pans.
 * - If the signed link expired (the tab was open for many hours) the load
 *   fails; `onExpired` lets the parent refetch fresh URLs once.
 */
export function SmartImage({
  src,
  alt,
  className,
  imgClassName,
  sizes = "(max-width: 640px) 100vw, 400px",
  zoomable = true,
  onExpired,
  fallback,
  priority = false,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  imgClassName?: string;
  sizes?: string;
  zoomable?: boolean;
  onExpired?: () => void;
  fallback?: React.ReactNode;
  priority?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = React.useState<string | null>(null);
  const expiredReported = React.useRef(false);

  // A new URL (fresh signature after a refetch) clears the error state.
  const failed = !!src && failedSrc === src;
  const loaded = !!src && loadedSrc === src;

  const handleError = () => {
    if (!src) return;
    setFailedSrc(src);
    if (onExpired && isGatewayUrl(src) && !expiredReported.current) {
      expiredReported.current = true;
      onExpired();
    }
  };

  if (!src || failed) {
    return (
      <div className={cn("flex items-center justify-center bg-wed-blush/40 text-zinc-400 [.admin-scope_&]:bg-admin-surface-2", className)}>
        {fallback ?? (
          <span className="flex flex-col items-center gap-1 text-xs">
            <ImageOff className="h-5 w-5" />
            {failed ? "Photo unavailable" : "No photo"}
          </span>
        )}
      </div>
    );
  }

  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={mediaVariant(src, "md")}
      srcSet={mediaSrcSet(src)}
      sizes={sizes}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      // A cached image can finish before React attaches onLoad (SSR +
      // hydration); the ref check catches that so it never stays invisible.
      ref={(el) => {
        if (el && el.complete && el.naturalWidth > 0 && loadedSrc !== src) setLoadedSrc(src);
      }}
      onLoad={() => setLoadedSrc(src)}
      onError={handleError}
      className={cn(
        "h-full w-full object-cover transition duration-500",
        loaded ? "opacity-100" : "opacity-0",
        imgClassName,
      )}
    />
  );

  return (
    <>
      <div className={cn("relative overflow-hidden bg-wed-blush/40 [.admin-scope_&]:bg-admin-surface-2", className)}>
        {!loaded && <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-wed-blush to-wed-petal/60" />}
        {zoomable ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="group block h-full w-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-wed-flamingo"
            aria-label={`View ${alt} in full size`}
          >
            {img}
            <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/45 p-1.5 text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
              <ZoomIn className="h-3.5 w-3.5" />
            </span>
          </button>
        ) : (
          img
        )}
      </div>
      {zoomable && <Lightbox open={open} onClose={() => setOpen(false)} src={src} alt={alt} />}
    </>
  );
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

const subscribeNoop = () => () => undefined;

/** Full-screen HD viewer. Mount-per-open keeps its state fresh without effects. */
export function Lightbox({
  open,
  onClose,
  src,
  alt,
}: {
  open: boolean;
  onClose: () => void;
  src: string;
  alt: string;
}) {
  // false during SSR/hydration, true in the browser - portals need document.body.
  const canPortal = React.useSyncExternalStore(subscribeNoop, () => true, () => false);
  if (!canPortal) return null;
  return createPortal(
    <AnimatePresence>{open && <LightboxBody key={src} src={src} alt={alt} onClose={onClose} />}</AnimatePresence>,
    document.body,
  );
}

function LightboxBody({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const [hdLoaded, setHdLoaded] = React.useState(false);
  const [hdFailed, setHdFailed] = React.useState(false);
  const [zoom, setZoom] = React.useState(1);
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });
  const [gesturing, setGesturing] = React.useState(false);
  const drag = React.useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const pinch = React.useRef<{ distance: number; zoom: number } | null>(null);
  const lastTap = React.useRef(0);

  const applyZoom = React.useCallback((next: number) => {
    const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(next * 100) / 100));
    setZoom(z);
    if (z === 1) setOffset({ x: 0, y: 0 });
  }, []);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(MAX_ZOOM, z + 0.5));
      if (e.key === "-")
        setZoom((z) => {
          const next = Math.max(MIN_ZOOM, z - 0.5);
          if (next === 1) setOffset({ x: 0, y: 0 });
          return next;
        });
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const hd = mediaVariant(src, "lg");
  const preview = mediaVariant(src, "sm");

  const onWheel = (e: React.WheelEvent) => applyZoom(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15));

  const onPointerDown = (e: React.PointerEvent) => {
    if (zoom <= 1 || e.pointerType === "touch") return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    setGesturing(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const start = drag.current;
    if (!start) return;
    setOffset({ x: start.ox + e.clientX - start.x, y: start.oy + e.clientY - start.y });
  };
  const endPointer = () => {
    drag.current = null;
    setGesturing(false);
  };

  const touchDistance = (t: React.TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      pinch.current = { distance: touchDistance(e.touches), zoom };
      setGesturing(true);
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTap.current < 300) applyZoom(zoom > 1 ? 1 : 2.5);
      lastTap.current = now;
      if (zoom > 1) {
        drag.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, ox: offset.x, oy: offset.y };
        setGesturing(true);
      }
    }
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const p = pinch.current;
    if (e.touches.length === 2 && p) {
      applyZoom((p.zoom * touchDistance(e.touches)) / p.distance);
      return;
    }
    const start = drag.current;
    if (e.touches.length === 1 && start) {
      setOffset({ x: start.ox + e.touches[0].clientX - start.x, y: start.oy + e.touches[0].clientY - start.y });
    }
  };
  const onTouchEnd = () => {
    pinch.current = null;
    drag.current = null;
    setGesturing(false);
  };

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label={alt}
    >
      <div
        className="relative flex h-full w-full touch-none select-none items-center justify-center overflow-hidden"
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onDoubleClick={() => applyZoom(zoom > 1 ? 1 : 2.5)}
        onClick={(e) => {
          if (e.target === e.currentTarget && zoom === 1) onClose();
        }}
        style={{ cursor: zoom > 1 ? (gesturing ? "grabbing" : "grab") : "zoom-in" }}
      >
        <div
          className="relative"
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
            transition: gesturing ? "none" : "transform 180ms ease-out",
          }}
        >
          {/* Blurred small rendition shows instantly (usually already cached). */}
          {!hdLoaded && preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt=""
              aria-hidden
              draggable={false}
              className="max-h-[92vh] max-w-[94vw] object-contain blur-md"
            />
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={hdFailed ? mediaVariant(src, "md") : hd}
            alt={alt}
            draggable={false}
            onLoad={() => setHdLoaded(true)}
            onError={() => {
              if (!hdFailed) setHdFailed(true);
              else setHdLoaded(true);
            }}
            className={cn(
              "max-h-[92vh] max-w-[94vw] object-contain shadow-2xl transition-opacity duration-300",
              hdLoaded ? "opacity-100" : "absolute inset-0 m-auto opacity-0",
            )}
          />
        </div>
        {!hdLoaded && (
          <span className="pointer-events-none absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading HD…
          </span>
        )}
      </div>

      <div className="absolute right-4 top-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => applyZoom(zoom - 0.5)}
          disabled={zoom <= MIN_ZOOM}
          className="rounded-full bg-white/10 p-2 text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-40"
          aria-label="Zoom out"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-[3rem] text-center text-xs font-medium text-white/80">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          onClick={() => applyZoom(zoom + 0.5)}
          disabled={zoom >= MAX_ZOOM}
          className="rounded-full bg-white/10 p-2 text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-40"
          aria-label="Zoom in"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="ml-2 rounded-full bg-white/10 p-2 text-white backdrop-blur transition hover:bg-white/20"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    </motion.div>
  );
}
