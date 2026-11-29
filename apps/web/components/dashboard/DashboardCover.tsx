"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Crown } from "lucide-react";

import coverArt from "@/app/assets/optimized/21.jpg";

/**
 * Member dashboard hero: the bangles-and-jasmine photo on the right fading
 * into cream on the left, where the greeting and the two actions sit. A
 * translucent panel on the right edge carries the brand tagline.
 */
export function DashboardCover({
  name,
  profileCompletion,
  membershipTier,
}: {
  name: string;
  profileCompletion: number;
  membershipTier: string;
}) {
  const firstName = name.split(" ")[0] || "there";
  const isPremium = !["silver", "free", ""].includes(membershipTier.toLowerCase());

  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
      <div className="relative min-h-[210px] overflow-hidden rounded-[22px] member-shadow border border-member-line sm:min-h-[224px]">
        <Image
          src={coverArt}
          alt=""
          fill
          priority
          sizes="(min-width: 1280px) 1320px, 100vw"
          placeholder="blur"
          className="object-cover object-[78%_center]"
        />
        {/* Cream wash so the text stays readable at every width. */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#fbf4ef] via-[#fbf4ef]/90 via-45% to-[#fbf4ef]/20 sm:via-[#fbf4ef]/70 sm:via-35% sm:to-transparent sm:to-60%" />

        <div className="relative z-10 flex min-h-[210px] flex-col justify-center px-6 py-6 sm:min-h-[224px] sm:max-w-[60%] sm:px-10">
          <p className="member-eyebrow">Welcome back</p>
          <h1 className="mt-2 font-heading text-[30px] font-semibold leading-[1.1] text-wed-mulberry sm:text-[38px]">
            Hello, {firstName} <span aria-hidden="true">👋</span>
          </h1>
          <p className="mt-2 max-w-[340px] text-[14px] leading-relaxed text-member-ink">
            Your profile is {profileCompletion}% complete. Finish it to unlock better matches and more profile visits.
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/dashboard/my-profile" className="btn-brand-gradient inline-flex h-10 items-center gap-2.5 px-5 text-[14px] font-semibold">
              {profileCompletion >= 90 ? "View Profile" : "Complete Profile"} <ArrowRight className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </Link>
            <Link href="/dashboard/membership" className="member-pill-outline h-10 px-5 text-[14px]">
              <Crown className="h-[18px] w-[18px] text-wed-fuchsia" strokeWidth={1.7} />
              {isPremium ? "Manage Membership" : "Upgrade Membership"}
            </Link>
          </div>
        </div>

        <div className="absolute right-6 top-1/2 z-10 hidden w-[150px] -translate-y-1/2 rounded-md bg-[#f6ddd9]/75 px-5 py-6 text-center backdrop-blur-[2px] xl:block">
          <p className="font-heading text-[15px] leading-[1.5] text-wed-mulberry">
            &ldquo;Meaningful Connections For Brighter Tomorrows&rdquo;
          </p>
          <span className="mx-auto mt-4 block h-px w-7 bg-wed-peony" />
        </div>
      </div>
    </motion.section>
  );
}
