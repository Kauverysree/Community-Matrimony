import { create } from "zustand";

export type Language = "en" | "ta";

interface LanguageState {
  language: Language;
  setLanguage: (language: Language) => void;
  hydrate: () => void;
}

const STORAGE_KEY = "cm_language";

export const useLanguageStore = create<LanguageState>((set) => ({
  language: "en",

  setLanguage: (language) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, language);
    }
    set({ language });
  },

  hydrate: () => {
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "en" || raw === "ta") set({ language: raw });
  },
}));
