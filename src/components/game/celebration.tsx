"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";

/** deterministic 0..1 noise so rendering stays pure */
const rand = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** Floating hearts + confetti burst, rendered on level completion. */
export function Celebration({ count = 36 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: rand(i, 1) * 100,
        delay: rand(i, 2) * 0.6,
        duration: 2.2 + rand(i, 3) * 1.8,
        size: 14 + rand(i, 4) * 22,
        rotate: rand(i, 5) * 360,
        char: ["💖", "💗", "💕", "✨", "💜", "🌸", "⭐"][i % 7],
      })),
    [count],
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden>
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute"
          style={{ left: `${p.left}%`, bottom: -40, fontSize: p.size }}
          initial={{ y: 0, opacity: 0, rotate: 0 }}
          animate={{ y: "-110vh", opacity: [0, 1, 1, 0], rotate: p.rotate, x: [0, 20, -20, 10] }}
          transition={{ duration: p.duration, delay: p.delay, ease: "easeOut" }}
        >
          {p.char}
        </motion.span>
      ))}
    </div>
  );
}
