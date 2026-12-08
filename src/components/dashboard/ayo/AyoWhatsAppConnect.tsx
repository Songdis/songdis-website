"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  disconnectAyoWhatsApp,
  getAyoWhatsApp,
  getAyoWhatsAppCode,
  type AyoWhatsAppCode,
  type AyoWhatsAppStatus,
} from "@/lib/api/ayoWhatsApp";

function WhatsAppIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.04 21.5h-.01a9.45 9.45 0 01-4.82-1.32l-.35-.2-3.58.94.96-3.49-.23-.36a9.43 9.43 0 01-1.45-5.03c0-5.22 4.25-9.47 9.48-9.47 2.53 0 4.91.99 6.7 2.78a9.41 9.41 0 012.77 6.7c0 5.23-4.25 9.45-9.47 9.45zm8.06-17.52A11.32 11.32 0 0012.04.65C5.76.65.65 5.76.65 12.04c0 2 .52 3.96 1.52 5.69L.55 23.35l5.75-1.51a11.37 11.37 0 005.73 1.46h.01c6.28 0 11.39-5.11 11.39-11.39 0-3.04-1.18-5.9-3.33-8.05z" />
    </svg>
  );
}

export default function AyoWhatsAppConnect() {
  const t = useTranslations("dashboard.ayo.whatsapp");
  const [status, setStatus] = useState<AyoWhatsAppStatus | null>(null);
  const [code, setCode] = useState<AyoWhatsAppCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await getAyoWhatsApp();
    if (res.data) setStatus(res.data);
    return res.data;
  }, []);

  useEffect(() => {
    let live = true;
    getAyoWhatsApp().then((res) => {
      if (live && res.data) setStatus(res.data);
    });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!code) return;
    const timer = setInterval(async () => {
      const s = await load();
      if (s?.linked) setCode(null);
    }, 4000);
    const expire = setTimeout(() => setCode(null), code.expires_in * 1000);
    return () => { clearInterval(timer); clearTimeout(expire); };
  }, [code, load]);

  if (!status?.available) return null;

  const start = async () => {
    setBusy(true);
    setError(null);
    const res = await getAyoWhatsAppCode();
    setBusy(false);
    if (res.data) setCode(res.data);
    else setError(res.error ?? t("error"));
  };

  const disconnect = async () => {
    setBusy(true);
    await disconnectAyoWhatsApp();
    setBusy(false);
    await load();
  };

  const chatLink = status.bot_number ? `https://wa.me/${status.bot_number.replace(/\D/g, "")}` : "#";

  return (
    <div className="rounded-2xl border border-[#25D366]/25 bg-[#25D366]/[0.06] p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-full bg-[#25D366]/15 text-[#25D366] flex items-center justify-center shrink-0">
            <WhatsAppIcon size={18} />
          </span>
          <div className="min-w-0">
            <p className="font-heading text-white uppercase text-xs tracking-wide">{t("title")}</p>
            <p className="font-body text-white/60 text-xs mt-0.5">
              {status.linked ? t("connected", { phone: status.phone ?? "" }) : t("text")}
            </p>
          </div>
        </div>

        {status.linked ? (
          <div className="flex items-center gap-2 shrink-0">
            <a href={chatLink} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#25D366] text-[#0E0808] font-heading uppercase text-[11px] tracking-widest px-4 py-2.5">
              <WhatsAppIcon size={14} /> {t("open")}
            </a>
            <button onClick={disconnect} disabled={busy} className="font-body text-white/50 hover:text-white text-xs px-2 py-2 disabled:opacity-50">
              {t("disconnect")}
            </button>
          </div>
        ) : !code ? (
          <button onClick={start} disabled={busy}
            className="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#25D366] text-[#0E0808] font-heading uppercase text-[11px] tracking-widest px-4 py-2.5 disabled:opacity-60">
            <WhatsAppIcon size={14} /> {busy ? t("loading") : t("connect")}
          </button>
        ) : null}
      </div>

      {code && !status.linked && (
        <div className="mt-4 rounded-xl bg-black/30 border border-white/[0.06] p-4 flex flex-col sm:flex-row sm:items-center gap-4 sm:justify-between">
          <div>
            <p className="font-body text-white/60 text-xs">{t("sendCode", { number: code.bot_number })}</p>
            <p className="font-heading text-white text-2xl tracking-[0.2em] mt-1 select-all">{code.code}</p>
            <p className="font-body text-white/40 text-[11px] mt-1">{t("expires", { minutes: Math.round(code.expires_in / 60) })}</p>
          </div>
          <a href={code.wa_link} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] text-[#0E0808] font-heading uppercase text-[11px] tracking-widest px-5 py-3">
            <WhatsAppIcon size={14} /> {t("openWithCode")}
          </a>
        </div>
      )}

      {error && <p className="font-body text-red-400 text-xs mt-3">{error}</p>}
    </div>
  );
}
