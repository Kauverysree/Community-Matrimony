import { create } from "zustand";

import { shadeHex } from "@/lib/utils/color";

export const DEFAULT_BRAND = "#6b214d";
export const DEFAULT_ACCENT = "#d84e71";

interface ThemeState {
  brand: string;
  accent: string;
  setColors: (brand: string, accent: string) => void;
  reset: () => void;
  hydrate: () => void;
}

const STORAGE_KEY = "cm_theme_overrides";

function applyToDocument(brand: string, accent: string) {
  if (typeof document === "undefined") return;
  const root = document.documentElement.style;
  root.setProperty("--color-brand", brand);
  root.setProperty("--color-brand-dark", shadeHex(brand, -0.15));
  root.setProperty("--color-brand-light", shadeHex(brand, 0.42));
  root.setProperty("--color-accent", accent);
  root.setProperty("--color-accent-dark", shadeHex(accent, -0.15));
  root.setProperty("--color-accent-light", shadeHex(accent, 0.42));
}

export const useThemeStore = create<ThemeState>((set) => ({
  brand: DEFAULT_BRAND,
  accent: DEFAULT_ACCENT,

  setColors: (brand, accent) => {
    applyToDocument(brand, accent);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ brand, accent }));
    }
    set({ brand, accent });
  },

  reset: () => {
    applyToDocument(DEFAULT_BRAND, DEFAULT_ACCENT);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    set({ brand: DEFAULT_BRAND, accent: DEFAULT_ACCENT });
  },

  hydrate: () => {
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const { brand, accent } = JSON.parse(raw) as { brand: string; accent: string };
      applyToDocument(brand, accent);
      set({ brand, accent });
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  },
}));
