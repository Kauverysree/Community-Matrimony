import { create } from "zustand";

const STORAGE_KEY = "cm_sidebar_expanded";

interface MemberNavState {
  /** Desktop sidebar: false = icon rail (the default), true = full menu. */
  expanded: boolean;
  /** Read the member's saved choice (browser only; call once after mount). */
  hydrate: () => void;
  toggle: () => void;
}

function save(expanded: boolean) {
  try {
    window.localStorage.setItem(STORAGE_KEY, expanded ? "1" : "0");
  } catch {
    // Private mode / blocked storage: the choice just lasts for this visit.
  }
}

/**
 * Whether the member sidebar is minimised. It starts minimised; the member's
 * own choice is remembered in this browser. A display preference only, not
 * business data.
 */
export const useMemberNavStore = create<MemberNavState>((set, get) => ({
  expanded: false,
  hydrate: () => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === "1") set({ expanded: true });
    } catch {
      // Keep the default.
    }
  },
  toggle: () => {
    const expanded = !get().expanded;
    save(expanded);
    set({ expanded });
  },
}));
