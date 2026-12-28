"use client";

import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";

const FOUNDED = 2024;
const CLOSED_KEY = "songdis.anniversary.closed";

function lagosToday() {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", year: "numeric", month: "numeric", day: "numeric" })
    .formatToParts(new Date());
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 6) * 0.45,
  duration: 3.2 + (i % 4) * 0.6,
  color: ["#C30100", "#FFFFFF", "#F5B700", "#FF5A4F"][i % 4],
  size: 5 + (i % 3) * 2,
}));

const noSubscribe = () => () => {};

function anniversaryYears() {
  const { year, month, day } = lagosToday();
  if (month !== 12 || day < 28) return 0;
  try {
    if (localStorage.getItem(CLOSED_KEY) === String(year)) return 0;
  } catch {}
  return year - FOUNDED;
}

export default function AnniversaryBanner() {
  const t = useTranslations("dashboard.anniversary");
  const [closed, setClosed] = useState(false);
  const years = useSyncExternalStore(noSubscribe, anniversaryYears, () => 0);

  if (closed || years < 1) return null;

  const close = () => {
    try {
      localStorage.setItem(CLOSED_KEY, String(lagosToday().year));
    } catch {}
    setClosed(true);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#C30100]/40 bg-gradient-to-br from-[#3A0605] via-[#1E0B0A] to-[#140C0C] p-6 sm:p-8">
      <style>{`
        @keyframes sdConfetti { 0% { transform: translateY(-20px) rotate(0deg); opacity: 0 } 10% { opacity: 1 } 100% { transform: translateY(260px) rotate(540deg); opacity: 0 } }
        @media (prefers-reduced-motion: reduce) { .sd-confetti { display: none } }
      `}</style>
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {CONFETTI.map((c, i) => (
          <span
            key={i}
            className="sd-confetti absolute top-0 rounded-sm"
            style={{
              left: `${c.left}%`,
              width: c.size,
              height: c.size * 1.6,
              background: c.color,
              animation: `sdConfetti ${c.duration}s linear ${c.delay}s infinite`,
            }}
          />
        ))}
        <div className="absolute -end-10 -top-16 h-56 w-56 rounded-full bg-[#C30100]/25 blur-3xl" />
      </div>

      <button
        onClick={close}
        aria-label={t("close")}
        className="absolute end-4 top-4 z-10 text-white/40 transition-colors hover:text-white"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>

      <div className="relative flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-8">
        <div className="flex items-center gap-4">
          <span className="font-heading text-7xl font-bold leading-none text-white sm:text-8xl">{years}</span>
          <div className="flex flex-col gap-2">
            <Image src="/images/logo.svg" alt="SongDis" width={108} height={39} unoptimized className="h-8 w-auto" />
            <span className="w-fit rounded-full bg-[#C30100] px-3 py-1 font-montserrat text-[11px] font-semibold uppercase tracking-wider text-white">
              {t("badge")}
            </span>
          </div>
        </div>
        <div className="max-w-xl">
          <p className="font-heading text-2xl font-bold text-white sm:text-3xl">{t("title", { years })}</p>
          <p className="mt-2 font-body text-sm leading-relaxed text-white/70">{t("body", { years })}</p>
          <p className="mt-3 font-body text-sm font-semibold text-white">{t("thanks")}</p>
        </div>
      </div>
    </div>
  );
}
