"use client";

/**
 * True only inside the Electron shell (apps/desktop), which exposes this
 * flag via its preload script's contextBridge (see
 * apps/desktop/preload.js - `window.electronAPI.isElectron`). Electron
 * never registers for FCM (see registerPush.ts) and instead gets native
 * Windows notifications through the IPC bridge in electronNotify.ts, so
 * every code path that decides "should I ask for push permission / call
 * getToken()" needs to know it's running inside the desktop shell, not a
 * regular browser tab or installed PWA.
 */
export function isElectron(): boolean {
  return typeof window !== "undefined" && Boolean(window.electronAPI?.isElectron);
}

export function electronAPI(): Window["electronAPI"] {
  return typeof window !== "undefined" ? window.electronAPI : undefined;
}
