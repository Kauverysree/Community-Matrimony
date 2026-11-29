export interface ElectronNewMessagePayload {
  notificationId: string;
  title: string;
  body: string;
  conversationId: string;
  senderId: string;
  url: string;
}

export interface ElectronAPI {
  isElectron: true;
  /** Forwards a WS `message.new` event to the Electron main process (see
   * apps/desktop/main.js) so it can show a native Windows notification when
   * the window isn't focused. Mirrors what the FCM data payload carries for
   * browser/PWA - see services/notifications-service/app/schemas.py's
   * PushSendRequest - so both paths converge on the same shape. */
  notifyNewMessage: (payload: ElectronNewMessagePayload) => void;
  /** Registers a listener for main-process-initiated navigation (fired when
   * the user clicks a native notification) - returns an unsubscribe fn. */
  onNavigate: (callback: (conversationId: string) => void) => () => void;
  isWindowFocused: () => Promise<boolean>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
