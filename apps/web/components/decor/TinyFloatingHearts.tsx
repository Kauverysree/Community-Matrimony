"use client";

import { motion } from "framer-motion";
import { Heart } from "lucide-react";

const HEARTS = [
  { top: "14%", left: "18%", size: 8, duration: 6, delay: 0 },
  { top: "62%", left: "8%", size: 6, duration: 7, delay: 1.2 },
  { top: "30%", left: "48%", size: 7, duration: 5.5, delay: 0.6 },
  { top: "78%", left: "38%", size: 9, duration: 6.5, delay: 2 },
  { top: "22%", left: "88%", size: 6, duration: 7.5, delay: 0.9 },
  { top: "70%", left: "82%", size: 8, duration: 6, delay: 1.6 },
];

export function TinyFloatingHearts() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {HEARTS.map((heart, index) => (
        <motion.span
          key={index}
          className="absolute"
          style={{ top: heart.top, left: heart.left }}
          animate={{
            x: [0, 8, -6, 0],
            y: [0, -14, -4, 0],
            opacity: [0.25, 0.55, 0.35, 0.25],
          }}
          transition={{ duration: heart.duration, delay: heart.delay, repeat: Infinity, ease: "easeInOut" }}
        >
          <Heart size={heart.size} className="fill-rose-300 text-rose-300" strokeWidth={1} />
        </motion.span>
      ))}
    </div>
  );
}
