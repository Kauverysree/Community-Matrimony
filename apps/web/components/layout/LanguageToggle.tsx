"use client";

import { cn } from "@/lib/utils";
import { useLanguageStore, type Language } from "@/lib/stores/language-store";

const OPTIONS: { value: Language; label: string }[] = [
  { value: "en", label: "EN" },
  { value: "ta", label: "த" },
];

export function LanguageToggle({ className }: { className?: string }) {
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border border-zinc-200 bg-zinc-100 p-0.5 text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-800",
        className,
      )}
      role="group"
      aria-label="Select language"
    >
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => setLanguage(option.value)}
          aria-pressed={language === option.value}
          className={cn(
            "rounded-full px-2.5 py-1 transition-colors",
            language === option.value
              ? "bg-rose-500 text-white"
              : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
