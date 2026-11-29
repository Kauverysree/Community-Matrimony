import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, UserPlus } from "lucide-react";

// Pre-composed cover art: blossoms on the left dissolving into the mehndi photo
// on the right, so the greeting sits on the soft side and the photo shows through.
import coverArt from "@/app/assets/optimized/1.png";

export function WelcomeHero({ name = "Admin", hasActivity = false }: { name?: string; hasActivity?: boolean }) {
  return (
    <div className="relative min-h-[236px] overflow-hidden rounded-2xl border border-wed-petal/70 shadow-[0_12px_32px_-16px_rgb(107_33_77_/_0.18)]">
      <Image
        src={coverArt}
        alt=""
        fill
        priority
        sizes="(min-width: 1280px) 1400px, 100vw"
        placeholder="blur"
        className="object-cover object-[center_35%]"
      />
      {/* Keeps the text legible on narrow screens where the photo half slides under it */}
      <div className="absolute inset-0 bg-gradient-to-r from-white/70 via-white/30 to-transparent sm:from-white/40 sm:via-transparent sm:via-45%" />

      <div className="relative z-10 flex min-h-[236px] flex-col justify-center gap-2.5 p-6 sm:max-w-[58%] sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-wed-flamingo">Welcome back</p>
        <h1 className="font-heading text-[30px] leading-tight text-wed-mulberry sm:text-[34px]">Hello, {name} 👋</h1>
        <p className="max-w-md text-[13px] leading-relaxed text-zinc-600">
          {hasActivity
            ? "Here's what's happening across the platform today."
            : "Your dashboard is ready. Metrics will appear here once member activity starts coming in."}
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          <Link
            href="/admin/approvals"
            className="btn-brand-gradient inline-flex h-10 items-center gap-2 px-5 text-[13px] font-semibold"
          >
            <ClipboardCheck className="h-4 w-4" /> Review Approvals <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/admin/brides/new"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-wed-petal bg-white/80 px-5 text-[13px] font-medium text-wed-mulberry backdrop-blur transition-colors hover:bg-wed-blush/60"
          >
            <UserPlus className="h-4 w-4 text-wed-fuchsia" /> Create Profile
          </Link>
        </div>
      </div>
    </div>
  );
}
