"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getSoFarProfiles, type SoFarProfile } from "@/lib/api/soFar";

export default function SoFarBanner() {
  const t = useTranslations("dashboard.soFar.banner");
  const [state, setState] = useState<{ year: number; profiles: SoFarProfile[] } | null>(null);

  useEffect(() => {
    let live = true;
    getSoFarProfiles().then((res) => { if (live && res.data) setState(res.data); });
    return () => { live = false; };
  }, []);

  const ready = state?.profiles.filter((p) => p.kind && p.kind !== "quiet") ?? [];
  if (!state || ready.length === 0) return null;

  const one = ready.length === 1 ? ready[0] : null;

  return (
    <Link href={one ? `/dashboard/so-far?artist=${one.id}` : "/dashboard/so-far"}
      className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-r from-[#C30100] via-[#7a0303] to-[#2a0808] p-5 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="font-heading text-white text-lg sm:text-xl">{t("title")}</p>
        <p className="font-body text-white/80 text-sm mt-1">
          {one ? t("text", { year: state.year, name: one.name ?? "" }) : t("textMany", { year: state.year })}
        </p>
      </div>
      <span className="shrink-0 rounded-full bg-white text-[#0E0808] font-heading uppercase text-[11px] tracking-widest px-4 py-2.5 group-hover:scale-105 transition-transform">
        {t("cta")}
      </span>
      <div aria-hidden className="absolute -end-10 -top-10 w-40 h-40 rounded-full bg-white/10 blur-2xl pointer-events-none" />
    </Link>
  );
}
