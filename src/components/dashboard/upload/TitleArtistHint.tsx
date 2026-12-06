"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { titleArtistProblem } from "@/lib/upload/titleArtist";

export function useTitleRule() {
  const t = useTranslations("dashboard.upload.titleRule");
  return useCallback((title: string, names: (string | null | undefined)[]): string | null => {
    const problem = titleArtistProblem(title, names);
    return problem ? t(problem) : null;
  }, [t]);
}

export default function TitleArtistHint({ title, names }: { title: string; names: (string | null | undefined)[] }) {
  const message = useTitleRule()(title, names);
  if (!message) return null;
  return <p className="font-body text-[#C30100] text-xs mt-1">{message}</p>;
}
