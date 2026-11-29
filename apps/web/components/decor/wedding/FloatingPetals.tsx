"use client";

import { motion } from "framer-motion";

const PETALS = [
  { top: "10%", left: "22%", size: 10, duration: 9, delay: 0 },
  { top: "58%", left: "6%", size: 8, duration: 11, delay: 1.5 },
  { top: "24%", left: "52%", size: 9, duration: 8, delay: 0.8 },
  { top: "80%", left: "40%", size: 12, duration: 10, delay: 2.4 },
  { top: "16%", left: "86%", size: 8, duration: 9.5, delay: 1.1 },
  { top: "68%", left: "78%", size: 10, duration: 8.5, delay: 2 },
];

/** Slow-drifting petal particles for hero/section backdrops. */
export function FloatingPetals({ className }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className ?? ""}`} aria-hidden="true">
      {PETALS.map((petal, index) => (
        <motion.span
          key={index}
          className="absolute rounded-[60%_40%_60%_40%] bg-wed-peony/40"
          style={{ top: petal.top, left: petal.left, width: petal.size, height: petal.size * 0.7 }}
          animate={{
            x: [0, 14, -10, 0],
            y: [0, 26, 10, 0],
            rotate: [0, 60, 140, 220],
            opacity: [0.2, 0.5, 0.35, 0.2],
          }}
          transition={{ duration: petal.duration, delay: petal.delay, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}
