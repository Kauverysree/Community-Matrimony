"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Bell, Crown, Settings } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ComingSoon } from "./ComingSoon";
import heroBg from "@/app/assets/20.jpg";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

export function DashboardHero({
  name,
  profileId,
  profileCompletion,
  lastLogin,
  membershipExpiry,
}: {
  name: string;
  profileId: string;
  profileCompletion: number;
  lastLogin: string;
  membershipExpiry: string;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
      <Card className="relative overflow-hidden border-wed-rose/20">
        <Image
          src={heroBg}
          alt=""
          fill
          sizes="(max-width: 1024px) 100vw, 1000px"
          quality={95}
          priority
          className="object-cover object-[center_25%]"
        />

        {/* Gradient scrim so the profile info sits directly on the photo */}
        <div className="absolute inset-0 bg-gradient-to-t from-wed-mulberry/90 via-wed-mulberry/40 to-wed-mulberry/5" />

        <div className="absolute right-4 top-4 flex gap-2">
          <Link href="/dashboard/notifications" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur hover:bg-white/30">
            <Bell className="h-4 w-4" />
          </Link>
          <Link href="/dashboard/my-profile" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur hover:bg-white/30">
            <Settings className="h-4 w-4" />
          </Link>
        </div>

        <div className="relative z-10 flex flex-col gap-6 p-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-1 gap-4">
            <div className="relative shrink-0">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/20 text-lg font-semibold text-white ring-2 ring-white/40 backdrop-blur">
                {name.charAt(0)}
              </div>
              <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-wed-gold text-wed-brown shadow-sm">
                <Crown className="h-2.5 w-2.5" />
              </span>
            </div>

            <div>
              <h1 className="text-2xl text-white sm:text-3xl">
                {greeting()}, {name.split(" ")[0]} 👋
              </h1>
              <p className="mt-0.5 text-xs text-white/70">{profileId}</p>
              <p className="mt-1 text-sm text-white/80">Your perfect match may be waiting today.</p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Badge className="bg-white/20 text-white">Verified Profile</Badge>
                <Badge className="gap-1 bg-wed-gold text-wed-brown">
                  <Crown className="h-3 w-3" /> Premium Member
                </Badge>
                <Badge variant="outline" className="border-white/40 bg-transparent text-white/90">
                  Horoscope Updated
                </Badge>
              </div>

              <div className="mt-4 flex flex-wrap gap-x-8 gap-y-1 text-xs text-white/70">
                <span>Last Login: {lastLogin}</span>
                <span>Membership Expiry: {membershipExpiry}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-start gap-3 sm:min-w-[220px]">
            <div className="w-full">
              <div className="mb-1 flex items-center justify-between text-xs font-medium text-white">
                <span>Profile Completion</span>
                <span>{profileCompletion}%</span>
              </div>
              <Progress value={profileCompletion} className="bg-white/25" indicatorClassName="bg-wed-gold" />
            </div>
            <div className="flex flex-wrap gap-2">
              <ComingSoon triggerClassName="inline-flex h-9 items-center justify-center rounded-full bg-white px-4 text-sm font-medium text-wed-mulberry hover:bg-white/90">
                Complete Profile
              </ComingSoon>
              <Link href="/dashboard/membership" className="inline-flex h-9 items-center justify-center rounded-full bg-wed-gold px-4 text-sm font-medium text-wed-brown hover:bg-wed-gold/90">
                Upgrade Membership
              </Link>
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
