"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getSoFar, getSoFarProfiles, type SoFarProfile, type SoFarRecap } from "@/lib/api/soFar";
import SoFarStory from "./SoFarStory";

const SEEN_KEY = "songdis.soFar.autoOpened";

export default function SoFarBanner() {
  const t = useTranslations("dashboard.soFar.banner");
  const [state, setState] = useState<{ year: number; profiles: SoFarProfile[] } | null>(null);
  const [popup, setPopup] = useState<SoFarRecap | null>(null);

  useEffect(() => {
    let live = true;
    getSoFarProfiles().then(async (res) => {
      if (!live || !res.data) return;
      setState(res.data);

      const unseen = res.data.profiles.find((p) => p.kind && p.kind !== "quiet" && !p.viewed);
      if (!unseen) return;
      const opened = sessionStorage.getItem(SEEN_KEY)?.split(",") ?? [];
      if (opened.includes(String(unseen.id))) return;
      sessionStorage.setItem(SEEN_KEY, [...opened, unseen.id].join(","));

      const recap = await getSoFar(unseen.id);
      if (live && recap.data) setPopup(recap.data);
    });
    return () => { live = false; };
  }, []);

  const ready = state?.profiles.filter((p) => p.kind && p.kind !== "quiet") ?? [];
  if (!state || ready.length === 0) return null;

  const one = ready.length === 1 ? ready[0] : null;

  return (
    <>
      {popup && <SoFarStory recap={popup} onClose={() => setPopup(null)} />}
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
    </>
  );
}
