"use client";

import * as React from "react";
import { Camera, Check, Image as ImageIcon, Loader2, RotateCcw, Video, VideoOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { blobToDataUrl, canvasToHdBlob, compressImage } from "@/lib/media/compress";

type Mode = "choice" | "camera" | "preview";
type CameraState = "idle" | "starting" | "live" | "denied" | "unsupported" | "unavailable";

// Raw file limit BEFORE compression - phone photos are often 5–15 MB; they
// are resized to a 2560px HD WebP (~0.3–1.5 MB) before anything is sent.
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
// Types the base64 JSON endpoints accept after compression.
const SENDABLE_TYPES = ["image/jpeg", "image/webp", "image/png"];
// Ask the camera for Full-HD; browsers fall back to the best they have.
const HD_VIDEO: MediaTrackConstraints = { width: { ideal: 1920 }, height: { ideal: 1080 } };
const VIDEO_READY_TIMEOUT_MS = 8000;
const BLACK_FRAME_SAMPLE_WIDTH = 80;
const BLACK_FRAME_MIN_RATIO = 0.02;

const debugLog = (...args: unknown[]) => {
  if (process.env.NODE_ENV !== "production") console.log(...args);
};

async function fileToHdDataUrl(file: File): Promise<string> {
  const result = await compressImage(file);
  if (!SENDABLE_TYPES.includes(result.type)) {
    throw new Error("unsupported-format");
  }
  return blobToDataUrl(result.blob);
}

// Some devices/virtual cameras deliver a stream that getUserMedia() resolves
// for, but the <video> element hasn't actually decoded a frame yet - a
// hidden/display:none video can also never fire this. Waiting for
// loadedmetadata (with a timeout) is the reliable signal that real pixels
// are coming, rather than assuming success once getUserMedia() resolves.
function waitForVideoReady(video: HTMLVideoElement, timeoutMs = VIDEO_READY_TIMEOUT_MS): Promise<void> {
  if (video.readyState >= 1 && video.videoWidth > 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      video.removeEventListener("loadedmetadata", onReady);
      reject(new Error("video-ready-timeout"));
    }, timeoutMs);
    function onReady() {
      window.clearTimeout(timer);
      video.removeEventListener("loadedmetadata", onReady);
      resolve();
    }
    video.addEventListener("loadedmetadata", onReady);
  });
}

// Non-zero videoWidth/videoHeight and readyState 4 only prove the browser is
// decoding *something* - some virtual cameras (e.g. "Windows Virtual
// Camera" passthroughs with no real source) still deliver frames that are
// entirely black. Sampling a downscaled frame for non-black pixels is what
// actually distinguishes "camera producing video" from "camera stream
// technically open but blank".
function isFrameBlack(video: HTMLVideoElement): boolean {
  const w = BLACK_FRAME_SAMPLE_WIDTH;
  const h = Math.max(1, Math.round((video.videoHeight / video.videoWidth) * w)) || 60;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return false;
  ctx.drawImage(video, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  let nonBlack = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > 10 || data[i + 1] > 10 || data[i + 2] > 10) nonBlack++;
  }
  const ratio = nonBlack / (w * h);
  debugLog("Non-black pixel ratio:", ratio);
  return ratio < BLACK_FRAME_MIN_RATIO;
}

/**
 * Selfie/photo capture: either a live camera shot (getUserMedia, Full-HD
 * when the camera supports it) or a gallery/file upload. Both are turned
 * into an HD (max 2560px) WebP/JPEG data URL - compressed, EXIF/GPS
 * stripped - see lib/media/compress.ts. Either path lands on a shared
 * preview step (Retake / Use Photo) before calling onCapture.
 */
export function SelfieCapture({
  value,
  onCapture,
  label = "Selfie Verification",
}: {
  value: string | null;
  onCapture: (dataUrl: string | null) => void;
  label?: string;
}) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [mode, setMode] = React.useState<Mode>(value ? "preview" : "choice");
  const [cameraState, setCameraState] = React.useState<CameraState>("idle");
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(value);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [cameras, setCameras] = React.useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = React.useState<string | null>(null);

  const stopStream = React.useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  // Mount-only cleanup: stopStream has a stable (empty-deps) identity, so
  // this effect runs its cleanup solely on unmount - never on a re-render -
  // which keeps the stream alive for as long as the modal stays open.
  React.useEffect(() => () => stopStream(), [stopStream]);

  // Camera labels are only populated by enumerateDevices() once permission
  // has been granted, so this is called after a successful getUserMedia()
  // rather than up front.
  const refreshCameraList = React.useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      setCameras(devices.filter((d) => d.kind === "videoinput"));
    } catch {
      // Non-fatal - the camera selector just won't be offered.
    }
  }, []);

  const startCamera = React.useCallback(
    async (deviceId?: string) => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraState("unsupported");
        return;
      }
      setCameraState("starting");
      setErrorMessage(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: deviceId ? { ...HD_VIDEO, deviceId: { exact: deviceId } } : { ...HD_VIDEO, facingMode: "user" },
          audio: false,
        });
        debugLog("Camera stream:", stream);
        const track = stream.getVideoTracks()[0];
        debugLog("Camera track:", {
          label: track?.label,
          readyState: track?.readyState,
          enabled: track?.enabled,
          muted: track?.muted,
          settings: track?.getSettings(),
          capabilities: track?.getCapabilities?.(),
        });

        const video = videoRef.current;
        if (!video) throw new Error("Video element is not available");

        streamRef.current = stream;
        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;

        await waitForVideoReady(video);
        await video.play();

        debugLog("Video element:", video);
        debugLog("Video readyState:", video.readyState);
        debugLog("Video dimensions:", video.videoWidth, video.videoHeight);

        setSelectedDeviceId(track?.getSettings().deviceId ?? deviceId ?? null);
        void refreshCameraList();

        if (video.videoWidth === 0 || video.videoHeight === 0) {
          stopStream();
          setErrorMessage(
            "Camera stream started, but the video preview could not be initialized. Please retry or select another camera.",
          );
          setCameraState("unavailable");
          return;
        }
        if (isFrameBlack(video)) {
          stopStream();
          setErrorMessage("The selected camera is not providing a video image. Please select another camera.");
          setCameraState("unavailable");
          return;
        }
        setCameraState("live");
      } catch (err) {
        debugLog("Camera start failed:", err);
        if (err instanceof Error && err.message === "video-ready-timeout") {
          stopStream();
          setErrorMessage(
            "Camera stream started, but the video preview could not be initialized. Please retry or select another camera.",
          );
          setCameraState("unavailable");
          return;
        }
        const name = err instanceof DOMException ? err.name : "";
        if (name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError") {
          setCameraState("unsupported");
        } else if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
          setErrorMessage(
            "Camera access was denied. Click the camera/lock icon in your browser's address bar, allow camera access for this site, then click Retry Camera.",
          );
          setCameraState("denied");
        } else {
          setErrorMessage("Could not start the camera. Close any other app using it, then try again.");
          setCameraState("denied");
        }
      }
    },
    [stopStream, refreshCameraList],
  );

  const openCamera = () => {
    setErrorMessage(null);
    // Switch to camera mode first so <video> mounts and videoRef attaches
    // before the getUserMedia promise (which yields to the event loop)
    // resolves.
    setMode("camera");
    void startCamera(selectedDeviceId ?? undefined);
  };

  const switchCamera = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const deviceId = e.target.value;
    stopStream();
    setSelectedDeviceId(deviceId);
    void startCamera(deviceId);
  };

  const cancelCamera = () => {
    stopStream();
    setCameraState("idle");
    setMode("choice");
  };

  const [processing, setProcessing] = React.useState(false);

  const capture = async () => {
    const video = videoRef.current;
    if (!video) return;
    // Full sensor resolution of the stream (e.g. 1920x1080) - not the
    // on-screen preview size - so the verification photo stays sharp.
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    stopStream();
    setCameraState("idle");
    setProcessing(true);
    try {
      const blob = await canvasToHdBlob(canvas);
      setPreviewUrl(blob ? await blobToDataUrl(blob) : canvas.toDataURL("image/jpeg", 0.9));
      setMode("preview");
    } finally {
      setProcessing(false);
    }
  };

  const openFilePicker = () => {
    setErrorMessage(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please choose an image file.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMessage("That image is too large. Please choose a photo under 25MB.");
      return;
    }
    setProcessing(true);
    try {
      const dataUrl = await fileToHdDataUrl(file);
      setPreviewUrl(dataUrl);
      setMode("preview");
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message === "unsupported-format"
          ? "This photo format isn't supported by your browser. Please choose a JPEG, PNG or WEBP photo."
          : "Could not process that image. Please try another photo.",
      );
    } finally {
      setProcessing(false);
    }
  };

  const retake = () => {
    setPreviewUrl(null);
    onCapture(null);
    setErrorMessage(null);
    setMode("choice");
  };

  const usePhoto = () => {
    if (previewUrl) onCapture(previewUrl);
  };

  const hiddenFileInput = (
    <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
  );

  if (mode === "preview" && previewUrl) {
    return (
      <div className="flex flex-col items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={previewUrl} alt="Selected photo" className="h-56 w-56 rounded-2xl border border-admin-border object-cover shadow-sm" />
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={retake}>
            <RotateCcw className="h-4 w-4" /> Retake
          </Button>
          <Button type="button" onClick={usePhoto}>
            <Check className="h-4 w-4" /> Use Photo
          </Button>
        </div>
      </div>
    );
  }

  if (mode === "camera") {
    return (
      <div className="flex flex-col items-center gap-3">
        {/* <video> stays mounted and visible (never display:none) for the
            whole camera flow - hiding it can stop some devices/virtual
            cameras from ever firing loadedmetadata, which is what caused
            the black-preview/infinite-spinner bug. Non-live states are
            shown as an overlay on top instead. */}
        <div className="relative flex h-64 w-full max-w-sm items-center justify-center overflow-hidden rounded-xl border border-admin-border bg-admin-surface-2">
          <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
          {cameraState !== "live" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-admin-surface-2 px-4 text-center text-sm text-zinc-400">
              {cameraState === "starting" && (
                <>
                  <Loader2 className="h-6 w-6 animate-spin" />
                  Opening camera…
                </>
              )}
              {cameraState === "denied" && (
                <>
                  <VideoOff className="h-6 w-6" />
                  {errorMessage ?? "Camera access was denied. Allow camera permission in your browser to capture a selfie."}
                </>
              )}
              {cameraState === "unsupported" && (
                <>
                  <VideoOff className="h-6 w-6" />
                  This browser/device doesn&apos;t support camera capture, or no camera was found. You can upload a photo
                  instead.
                </>
              )}
              {cameraState === "unavailable" && (
                <>
                  <VideoOff className="h-6 w-6" />
                  {errorMessage ?? "The selected camera is not providing a video image. Please select another camera."}
                </>
              )}
            </div>
          )}
        </div>
        {cameras.length > 1 && (
          <Select
            value={selectedDeviceId ?? ""}
            onChange={switchCamera}
            disabled={cameraState === "starting"}
            className="max-w-sm"
            aria-label="Choose camera"
          >
            {!selectedDeviceId && <option value="">Choose a camera…</option>}
            {cameras.map((cam, i) => (
              <option key={cam.deviceId} value={cam.deviceId}>
                {cam.label || `Camera ${i + 1}`}
              </option>
            ))}
          </Select>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          {cameraState === "live" && (
            <Button type="button" onClick={capture} disabled={processing}>
              <Camera className="h-4 w-4" /> Capture Photo
            </Button>
          )}
          {(cameraState === "denied" || cameraState === "unsupported" || cameraState === "unavailable") && (
            <Button type="button" variant="outline" onClick={() => startCamera(selectedDeviceId ?? undefined)}>
              <Camera className="h-4 w-4" /> Retry Camera
            </Button>
          )}
          <Button type="button" variant="outline" onClick={cancelCamera}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="m-[13px] flex h-64 w-full max-w-sm flex-col items-center justify-center gap-2 rounded-xl border border-admin-border bg-admin-surface-2 text-sm text-zinc-400">
        <Video className="h-6 w-6" />
        {label} - take a selfie or upload a photo
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" onClick={openCamera}>
          <Camera className="h-4 w-4" /> Take Selfie
        </Button>
        <Button type="button" variant="outline" onClick={openFilePicker} disabled={processing}>
          {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />} Upload Photo
        </Button>
      </div>
      {errorMessage && <p className="max-w-sm text-center text-xs text-red-500">{errorMessage}</p>}
      {hiddenFileInput}
    </div>
  );
}
