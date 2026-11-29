"use client";

import Link from "next/link";
import { Heart } from "lucide-react";

import { useUIStore } from "@/lib/stores/ui-store";
import { LanguageToggle } from "@/components/layout/LanguageToggle";

interface SiteHeaderProps {
  tagline?: string;
  /**
   * "light" is the default white header used on internal pages.
   * "transparent" sits directly on a themed hero background (white text).
   * "pink" is a white header with a heart logo and pink accents, for a light hero.
   */
  variant?: "light" | "transparent" | "pink";
  /** Shorter bar with the tagline hidden - for fitting a hero in one screen. */
  dense?: boolean;
}

export function SiteHeader({
  tagline = "Find your perfect life partner",
  variant = "light",
  dense = false,
}: SiteHeaderProps) {
  const openLoginModal = useUIStore((state) => state.openLoginModal);
  const isTransparent = variant === "transparent";
  const isPink = variant === "pink";

  return (
    <header
      className={
        isTransparent ? "sticky top-0 z-50 bg-transparent" : "sticky top-0 z-50 bg-white shadow-md"
      }
    >
      <div className={`mx-auto flex ${dense ? "h-14" : "h-20"} max-w-7xl items-center justify-between px-6`}>
        <div className="flex items-center gap-3">
          {isTransparent && (
            <span className="hidden h-9 w-9 shrink-0 rounded-full bg-white sm:block" aria-hidden="true" />
          )}
          {isPink && (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-500">
              <Heart className="h-4 w-4 fill-white text-white" />
            </span>
          )}
          <div>
            <h1
              className={
                isTransparent
                  ? "text-2xl font-bold text-white"
                  : isPink
                    ? `${dense ? "text-lg" : "text-2xl"} font-bold text-rose-600`
                    : "text-2xl font-bold text-brand"
              }
            >
              Community Matrimony
            </h1>
            {!dense && (
              <p className={isTransparent ? "text-xs text-white/80" : "text-xs text-zinc-500"}>{tagline}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <LanguageToggle />

          {variant === "light" && (
            <span className="hidden text-sm font-medium text-zinc-800 lg:block">Already a member?</span>
          )}

          <button
            type="button"
            onClick={openLoginModal}
            className={
              isTransparent
                ? "rounded-full border border-white px-6 py-2 text-sm font-semibold text-white transition hover:bg-white hover:text-rose-600"
                : isPink
                  ? "text-sm font-semibold text-zinc-700 transition hover:text-rose-600"
                  : "rounded-full border border-accent px-8 py-2 text-sm font-semibold text-accent transition hover:bg-accent hover:text-white"
            }
          >
            {isPink ? "Sign In" : "LOGIN"}
          </button>

          {isTransparent && (
            <Link
              href="/register"
              className="hidden rounded-full bg-white px-6 py-2 text-sm font-semibold text-rose-600 shadow-md transition hover:bg-white/90 sm:block"
            >
              SIGN UP
            </Link>
          )}

          {isPink && (
            <Link
              href="/register"
              className="hidden rounded-full bg-rose-500 px-6 py-2 text-sm font-semibold text-white shadow-md transition hover:bg-rose-600 sm:block"
            >
              Help
            </Link>
          )}

          {variant === "light" && (
            <details className="relative">
              <summary className="list-none cursor-pointer select-none text-sm font-medium text-zinc-600 hover:text-zinc-900">
                Help ▾
              </summary>
              <div className="absolute right-0 mt-2 w-40 rounded-lg border border-zinc-200 bg-white p-3 text-center text-sm text-zinc-600 shadow-lg">
                Coming soon
              </div>
            </details>
          )}
        </div>
      </div>
    </header>
  );
}
