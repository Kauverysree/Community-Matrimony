"use client";

import { motion } from "framer-motion";

const COLORS = ["#c2707a", "#c9a15e", "#e8b4b8", "#f4d9a0", "#a85862"];

// Deterministic pseudo-random noise (no Math.random) so the burst layout
// stays stable across re-renders instead of reshuffling every render.
function noise(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

export function ConfettiBurst({ count = 36 }: { count?: number }) {
  const pieces = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + noise(i) * 0.5;
    const distance = 120 + noise(i + 0.31) * 160;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance - 40;
    return {
      id: i,
      x,
      y,
      rotate: noise(i + 0.62) * 360,
      color: COLORS[i % COLORS.length],
      delay: noise(i + 0.93) * 0.15,
      size: 6 + noise(i + 0.17) * 6,
    };
  });

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute rounded-sm"
          style={{ width: p.size, height: p.size * 0.6, backgroundColor: p.color }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: p.y + 160, opacity: 0, rotate: p.rotate }}
          transition={{ duration: 1.4, delay: p.delay, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}
