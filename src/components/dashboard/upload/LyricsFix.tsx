"use client";

import Image from "next/image";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { cleanLyrics, lyricsIssues } from "@/lib/upload/lyrics";

export default function LyricsFix({ value, onFix }: { value: string; onFix: (lyrics: string) => void }) {
  const t = useTranslations("dashboard.upload.track");
  const [fixed, setFixed] = useState(false);
  const issues = lyricsIssues(value);
  const found = issues.labels + issues.repeats + issues.emojis > 0;

  if (!found) {
    return fixed ? <p className="mt-1.5 font-body text-[11px] text-emerald-400/80">{t("lyricsFixed")}</p> : null;
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-amber-400/25 bg-amber-400/[0.06] px-3 py-2">
      <p className="flex-1 min-w-[180px] font-body text-[11px] text-amber-200/80">{t("lyricsFlag")}</p>
      <button
        type="button"
        onClick={() => { onFix(cleanLyrics(value)); setFixed(true); }}
        className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-body text-xs font-semibold text-black hover:bg-white/90"
      >
        <Image src="/images/ayo.png" alt="Ayo" width={16} height={16} unoptimized />
        {t("lyricsFix")}
      </button>
    </div>
  );
}
