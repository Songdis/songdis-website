"use client";

import { useSyncExternalStore } from "react";
import { isAnniversary } from "./AnniversaryBanner";

const PIECES = Array.from({ length: 40 }, (_, i) => ({
  left: (i * 37 + (i % 3) * 11) % 100,
  delay: ((i * 7) % 20) * 0.4,
  duration: 6 + (i % 5) * 1.3,
  drift: ((i % 7) - 3) * 18,
  color: ["#C30100", "#FFFFFF", "#F5B700", "#FF5A4F"][i % 4],
  size: 5 + (i % 3) * 2,
  round: i % 5 === 0,
}));

const noSubscribe = () => () => {};

export default function AnniversaryConfetti() {
  const on = useSyncExternalStore(noSubscribe, isAnniversary, () => false);
  if (!on) return null;

  return (
    <div aria-hidden className="sd-confetti-layer pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      <style>{`
        @keyframes sdConfettiFall {
          0% { transform: translate3d(0, -5vh, 0) rotate(0deg); opacity: 0 }
          8% { opacity: 0.9 }
          100% { transform: translate3d(var(--sd-drift), 105vh, 0) rotate(720deg); opacity: 0.9 }
        }
        @media (prefers-reduced-motion: reduce) { .sd-confetti-layer { display: none } }
      `}</style>
      {PIECES.map((p, i) => (
        <span
          key={i}
          className="absolute top-0"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 1.6,
            borderRadius: p.round ? "9999px" : "2px",
            background: p.color,
            opacity: 0,
            ["--sd-drift" as string]: `${p.drift}px`,
            animation: `sdConfettiFall ${p.duration}s linear ${p.delay}s infinite`,
          }}
        />
      ))}
    </div>
  );
}
