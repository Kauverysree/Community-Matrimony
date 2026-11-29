"use client";

import { motion } from "framer-motion";
import { Heart } from "lucide-react";

export function HeartLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <motion.div
        animate={{ scale: [1, 1.25, 1] }}
        transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
      >
        <Heart className="h-9 w-9 fill-admin-primary text-admin-primary drop-shadow" />
      </motion.div>
      <p className="text-sm font-medium text-admin-primary-dark">{label}</p>
    </div>
  );
}
