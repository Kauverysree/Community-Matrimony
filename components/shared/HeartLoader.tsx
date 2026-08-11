"use client";

import { motion } from "framer-motion";
import { Heart } from "lucide-react";

export function HeartLoader({ label = "Loading…", fullScreen = true }: { label?: string; fullScreen?: boolean }) {
  return (
    <div className={fullScreen ? "flex min-h-[60vh] w-full flex-col items-center justify-center gap-3" : "flex w-full flex-col items-center justify-center gap-3 py-12"}>
      <motion.div animate={{ scale: [1, 1.25, 1] }} transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}>
        <Heart className="h-9 w-9 fill-wed-flamingo text-wed-flamingo drop-shadow" />
      </motion.div>
      <p className="text-sm font-medium text-wed-mulberry/70">{label}</p>
    </div>
  );
}
