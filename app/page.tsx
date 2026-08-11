import { HeroRegisterCard } from "@/components/home/hero-register-card";
import { TrustStats } from "@/components/home/trust-stats";
import { CompatibilityCheckButton } from "@/components/home/CompatibilityCheckButton";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { DiagonalBackdrop } from "@/components/decor/DiagonalBackdrop";
import { TinyFloatingHearts } from "@/components/decor/TinyFloatingHearts";
import photo1 from "@/app/assets/7.png";

export default function Home() {
  return (
    <div id="home" className="relative flex h-screen flex-col overflow-hidden">
      <DiagonalBackdrop />
      <TinyFloatingHearts />

      <div className="relative z-10 flex h-full flex-col">
        <SiteHeader variant="pink" dense />

        <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-center gap-8 px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-6">
          <div className="flex flex-col items-start gap-3 lg:-translate-x-6">
            <span className="rounded-full bg-rose-50 px-4 py-1 text-xs font-semibold uppercase tracking-[0.15em] text-rose-600">
              Trusted Tamil Matrimony
            </span>

            <h1 className="text-4xl font-bold leading-tight text-zinc-900 sm:text-5xl">
              Find your{" "}
              <span className="text-5xl font-normal text-rose-500 sm:text-6xl">
                Perfect Match
              </span>
            </h1>

            <p className="max-w-sm text-base text-zinc-600">
              Trusted by thousands of Tamil families. Connecting compatible Tamil brides and grooms.
            </p>

            <div className="mt-1 flex items-center gap-6">
              <CompatibilityCheckButton className="rounded-full bg-rose-500 px-7 py-2.5 text-sm font-bold uppercase tracking-wide text-white shadow-lg transition hover:bg-rose-600">
                Compatible Check
              </CompatibilityCheckButton>
              <a href="#why-us" className="text-sm font-semibold text-rose-600 underline-offset-4 hover:underline">
                Contact Us
              </a>
            </div>
          </div>

          <div id="register-card" className="w-full justify-self-center lg:justify-self-start">
            <HeroRegisterCard photo={photo1} />
          </div>
        </main>

        <div id="why-us" className="border-t border-rose-100 bg-white/70 px-6 py-4 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-center">
            <TrustStats compact />
          </div>
        </div>
      </div>
    </div>
  );
}
