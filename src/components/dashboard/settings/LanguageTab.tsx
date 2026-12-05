"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { LOCALES } from "@/i18n/config";
import { saveUserLocale } from "@/lib/api/auth";
import { patchCachedUserLocale, saveLocaleCookie } from "@/lib/locale";

export default function LanguageTab() {
  const t = useTranslations("dashboard.settings.language");
  const tl = useTranslations("language");
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const choose = (code: string) => {
    if (code === locale) return;
    saveLocaleCookie(code);
    patchCachedUserLocale(code);
    void saveUserLocale(code);
    startTransition(() => router.refresh());
  };

  return (
    <div className="rounded-2xl border border-white/[0.06] bg-[#180F0F] p-5 sm:p-6">
      <h2 className="font-heading text-white uppercase text-sm tracking-wide">{t("title")}</h2>
      <p className="font-body text-white/50 text-xs sm:text-sm mt-1 mb-5">{t("text")}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" role="radiogroup" aria-label={tl("label")}>
        {LOCALES.map((l) => {
          const active = l.code === locale;
          return (
            <button
              key={l.code}
              type="button"
              role="radio"
              aria-checked={active}
              lang={l.code}
              disabled={pending}
              onClick={() => choose(l.code)}
              className={[
                "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-start transition-colors [touch-action:manipulation] disabled:opacity-60",
                active
                  ? "border-[#C30100] bg-[#C30100]/10"
                  : "border-white/[0.08] bg-[#0E0808] hover:border-white/20 active:bg-white/5",
              ].join(" ")}
            >
              <span className="flex flex-col">
                <span className="font-body text-white text-sm">{l.name}</span>
                {l.name !== l.english && <span className="font-body text-white/40 text-[11px]">{l.english}</span>}
              </span>
              <span className="flex items-center gap-2">
                {"beta" in l && l.beta && (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-white/50">
                    {tl("beta")}
                  </span>
                )}
                <span
                  className={[
                    "w-4 h-4 rounded-full border flex items-center justify-center",
                    active ? "border-[#C30100]" : "border-white/25",
                  ].join(" ")}
                >
                  {active && <span className="w-2 h-2 rounded-full bg-[#C30100]" />}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <p className="font-body text-white/35 text-[11px] mt-4">{t("note")}</p>
    </div>
  );
}
