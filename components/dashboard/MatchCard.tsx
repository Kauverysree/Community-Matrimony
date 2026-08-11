"use client";

import { motion } from "framer-motion";
import { BadgeCheck, Gem } from "lucide-react";

import type { MatchProfile } from "@/lib/demo/dashboard-mock";
import { Card } from "@/components/ui/card";
import { ComingSoon } from "./ComingSoon";

export function MatchCard({ profile }: { profile: MatchProfile }) {
  return (
    <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.15 }} className="w-full">
      <ComingSoon className="block w-full" triggerClassName="block w-full text-left">
        <Card className="flex w-full flex-col gap-0 overflow-hidden border-none p-0 shadow-none">
          <div className="relative aspect-[4/5] w-full shrink-0 overflow-hidden rounded-2xl bg-wed-blush">
            <div className="flex h-full w-full items-center justify-center text-2xl font-medium text-wed-mulberry/40">
              {profile.name.charAt(0)}
            </div>
            {profile.online && (
              <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-medium text-emerald-600">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Online
              </span>
            )}
            {profile.premium && (
              <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-wed-gold text-white">
                <Gem className="h-3 w-3" />
              </span>
            )}
          </div>
          <div className="flex flex-col gap-0.5 px-0.5 py-2">
            <p className="flex items-center gap-1 truncate text-sm font-semibold text-zinc-900">
              <span className="truncate">{profile.name}</span>
              {profile.verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-wed-flamingo" />}
            </p>
            <p className="text-xs text-zinc-500">
              {profile.age} Yrs, {profile.height}
            </p>
          </div>
        </Card>
      </ComingSoon>
    </motion.div>
  );
}
