"use client";

import { motion } from "framer-motion";
import { Heart } from "lucide-react";

const HEARTS = [
  { top: "8%", left: "12%", size: 18, delay: 0 },
  { top: "20%", left: "82%", size: 14, delay: 0.6 },
  { top: "48%", left: "6%", size: 12, delay: 1.1 },
  { top: "68%", left: "88%", size: 20, delay: 0.3 },
  { top: "82%", left: "18%", size: 14, delay: 0.9 },
  { top: "36%", left: "92%", size: 10, delay: 1.4 },
];

export function FloatingHearts() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {HEARTS.map((heart, index) => (
        <motion.span
          key={index}
          className="absolute"
          style={{ top: heart.top, left: heart.left }}
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 4, delay: heart.delay, repeat: Infinity, ease: "easeInOut" }}
        >
          <Heart size={heart.size} className="text-white/35" strokeWidth={1.5} />
        </motion.span>
      ))}
    </div>
  );
}
