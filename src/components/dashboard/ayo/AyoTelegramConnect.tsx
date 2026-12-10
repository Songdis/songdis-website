"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  disconnectAyoTelegram,
  getAyoTelegram,
  getAyoTelegramCode,
  type AyoTelegramCode,
  type AyoTelegramStatus,
} from "@/lib/api/ayoTelegram";

function TelegramIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M21.94 4.3a1.2 1.2 0 00-1.24-.2L2.9 11.05c-.83.33-.82 1.5.02 1.81l4.5 1.66 1.74 5.6c.2.66 1.03.86 1.51.37l2.55-2.6 4.6 3.4c.6.44 1.45.11 1.6-.62l3.03-14.42c.1-.48-.07-.98-.51-1.25zM9.9 14.3l-.4 3.62-1.32-4.26 9.9-6.48-8.18 7.12z" />
    </svg>
  );
}

export default function AyoTelegramConnect() {
  const t = useTranslations("dashboard.ayo.telegram");
  const [status, setStatus] = useState<AyoTelegramStatus | null>(null);
  const [code, setCode] = useState<AyoTelegramCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await getAyoTelegram();
    if (res.data) setStatus(res.data);
    return res.data;
  }, []);

  useEffect(() => {
    let live = true;
    getAyoTelegram().then((res) => {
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
    const res = await getAyoTelegramCode();
    setBusy(false);
    if (res.data) {
      setCode(res.data);
      window.open(res.data.link, "_blank", "noopener,noreferrer");
    } else {
      setError(res.error ?? t("error"));
    }
  };

  const disconnect = async () => {
    setBusy(true);
    await disconnectAyoTelegram();
    setBusy(false);
    await load();
  };

  return (
    <div className="rounded-2xl border border-[#2AABEE]/25 bg-[#2AABEE]/[0.06] p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-full bg-[#2AABEE]/15 text-[#2AABEE] flex items-center justify-center shrink-0">
            <TelegramIcon size={18} />
          </span>
          <div className="min-w-0">
            <p className="font-heading text-white uppercase text-xs tracking-wide">{t("title")}</p>
            <p className="font-body text-white/60 text-xs mt-0.5">
              {status.linked ? t("connected", { name: status.name ?? "Telegram" }) : t("text")}
            </p>
          </div>
        </div>

        {status.linked ? (
          <div className="flex items-center gap-2 shrink-0">
            <a href={status.bot_link ?? "#"} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#2AABEE] text-white font-heading uppercase text-[11px] tracking-widest px-4 py-2.5">
              <TelegramIcon size={14} /> {t("open")}
            </a>
            <button onClick={disconnect} disabled={busy} className="font-body text-white/50 hover:text-white text-xs px-2 py-2 disabled:opacity-50">
              {t("disconnect")}
            </button>
          </div>
        ) : (
          <button onClick={start} disabled={busy}
            className="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#2AABEE] text-white font-heading uppercase text-[11px] tracking-widest px-4 py-2.5 disabled:opacity-60">
            <TelegramIcon size={14} /> {busy ? t("loading") : t("connect")}
          </button>
        )}
      </div>

      {code && !status.linked && (
        <div className="mt-4 rounded-xl bg-black/30 border border-white/[0.06] p-4 flex flex-col sm:flex-row sm:items-center gap-4 sm:justify-between">
          <p className="font-body text-white/60 text-xs">{t("waiting")}</p>
          <a href={code.link} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#2AABEE] text-white font-heading uppercase text-[11px] tracking-widest px-5 py-3">
            <TelegramIcon size={14} /> {t("openAgain")}
          </a>
        </div>
      )}

      {error && <p className="font-body text-red-400 text-xs mt-3">{error}</p>}
    </div>
  );
}
