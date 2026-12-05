"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { LOCALES } from "@/i18n/config";
import { isAuthenticated, saveUserLocale } from "@/lib/api/auth";
import { patchCachedUserLocale, saveLocaleCookie } from "@/lib/locale";

export default function LanguageSwitcher({
  align = "end",
  className = "",
}: {
  align?: "start" | "end";
  className?: string;
}) {
  const t = useTranslations("language");
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (code: string) => {
    setOpen(false);
    if (code === locale) return;
    saveLocaleCookie(code);
    if (isAuthenticated()) {
      patchCachedUserLocale(code);
      void saveUserLocale(code);
    }
    startTransition(() => router.refresh());
  };

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t("choose")}
        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-2 font-body text-xs uppercase tracking-wider text-white/80 transition-colors hover:border-white/40 hover:text-white active:bg-white/10 [touch-action:manipulation] [-webkit-tap-highlight-color:transparent]"
      >
        <GlobeIcon spinning={pending} />
        <span>{locale}</span>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t("label")}
          className={[
            "absolute top-full z-[60] mt-2 max-h-[70vh] w-56 overflow-y-auto rounded-xl border border-white/10 bg-[#1A0F0F] p-1.5 shadow-2xl shadow-black/60",
            align === "end" ? "end-0" : "start-0",
          ].join(" ")}
        >
          {LOCALES.map((l) => {
            const active = l.code === locale;
            return (
              <li key={l.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  lang={l.code}
                  onClick={() => choose(l.code)}
                  className={[
                    "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-start font-body text-sm transition-colors [touch-action:manipulation]",
                    active ? "bg-[#C30100]/20 text-white" : "text-white/75 hover:bg-white/5 hover:text-white active:bg-white/10",
                  ].join(" ")}
                >
                  <span className="flex flex-col">
                    <span>{l.name}</span>
                    {l.name !== l.english && <span className="text-[11px] text-white/40">{l.english}</span>}
                  </span>
                  {"beta" in l && l.beta && (
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-white/50">
                      {t("beta")}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function GlobeIcon({ spinning }: { spinning: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={spinning ? "animate-spin" : ""}
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  );
}
