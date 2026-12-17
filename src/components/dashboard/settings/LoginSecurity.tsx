"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { OtpInput } from "@/components/auth/AuthPrimitives";
import { confirmEmailCodes, getAccountSecurity, logoutEverywhere, startEmailCodes, type AccountSecurity } from "@/lib/api/auth";

export default function LoginSecurity() {
  const t = useTranslations("dashboard.settings.security");
  const router = useRouter();
  const [info, setInfo] = useState<AccountSecurity | null>(null);
  const [pending, setPending] = useState<{ challenge: string; enable: boolean; hint?: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getAccountSecurity().then((res) => {
      if (live && res.data) setInfo(res.data);
    });
    return () => { live = false; };
  }, []);

  const start = async (enable: boolean) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await startEmailCodes(enable);
    setBusy(false);
    if (res.error || !res.data?.challenge) {
      setError(res.error ?? t("codeFailed"));
      return;
    }
    setCode("");
    setPending({ challenge: res.data.challenge, enable, hint: res.data.email_hint });
  };

  const confirm = async () => {
    if (!pending || code.length !== 6) return;
    setBusy(true);
    setError(null);
    const res = await confirmEmailCodes(pending.challenge, code);
    setBusy(false);
    if (res.error || !res.data) {
      setCode("");
      setError(res.status === 410 ? t("codeExpired") : res.error ?? t("codeWrong"));
      if (res.status === 410) setPending(null);
      return;
    }
    const enabled = res.data.two_factor_email;
    setInfo((i) => (i ? { ...i, two_factor_email: enabled } : i));
    setNotice(enabled ? t("codesOn") : t("codesOff"));
    setPending(null);
  };

  const everywhere = async () => {
    if (!window.confirm(t("everywhereConfirm"))) return;
    setBusy(true);
    await logoutEverywhere();
    setBusy(false);
    router.replace("/sign-in");
  };

  const on = !!info?.two_factor_email;

  return (
    <div className="rounded-2xl border border-dashed border-[#C30100]/30 bg-[#180F0F] p-6 mt-6">
      <p className="font-nulshock text-white uppercase text-sm tracking-wide mb-1">{t("codesTitle")}</p>
      <p className="font-montserrat text-white/40 text-xs mb-5">{t("codesSubtitle")}</p>

      {error && <p className="font-montserrat text-red-400 text-xs mb-3" role="alert">{error}</p>}
      {notice && <p className="font-montserrat text-emerald-400/80 text-xs mb-3">{notice}</p>}

      {pending ? (
        <div className="flex flex-col gap-4">
          <p className="font-montserrat text-white/70 text-sm">{t("codeSent", { email: pending.hint ?? "" })}</p>
          <OtpInput value={code} onChange={setCode} />
          <div className="flex gap-3">
            <button type="button" onClick={() => setPending(null)} className="flex-1 font-montserrat text-white/60 text-xs rounded-full border border-white/15 px-4 py-3 min-h-[44px]">
              {t("cancel")}
            </button>
            <button type="button" onClick={confirm} disabled={busy || code.length !== 6} className="flex-1 font-nulshock text-white uppercase text-xs tracking-widest rounded-full border border-[#C30100] bg-[#C30100]/10 hover:bg-[#C30100] px-4 py-3 min-h-[44px] disabled:opacity-50">
              {busy ? t("working") : pending.enable ? t("turnOn") : t("turnOff")}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-montserrat text-white text-sm">{on ? t("statusOn") : t("statusOff")}</p>
            <p className="font-montserrat text-white/40 text-xs mt-0.5">{on ? t("statusOnHint", { email: info?.email_hint ?? "" }) : t("statusOffHint")}</p>
          </div>
          <button
            type="button"
            onClick={() => start(!on)}
            disabled={busy || !info}
            className="shrink-0 font-montserrat text-xs rounded-full border border-[#C30100] px-4 py-2.5 min-h-[40px] text-white hover:bg-[#C30100] disabled:opacity-50"
          >
            {busy ? t("working") : on ? t("turnOff") : t("turnOn")}
          </button>
        </div>
      )}

      <div className="h-px bg-white/10 my-6" />

      <p className="font-nulshock text-white uppercase text-sm tracking-wide mb-1">{t("devicesTitle")}</p>
      <p className="font-montserrat text-white/40 text-xs mb-4">{t("devicesSubtitle")}</p>
      {info && info.devices.length > 0 && (
        <ul className="mb-4 flex flex-col gap-2">
          {info.devices.map((d, i) => (
            <li key={i} className="flex justify-between font-montserrat text-xs text-white/70">
              <span>{d.label ?? t("unknownDevice")}</span>
              <span className="text-white/40">{d.last_seen_at ? new Date(d.last_seen_at).toLocaleDateString() : ""}</span>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={everywhere} disabled={busy} className="w-full font-montserrat text-xs rounded-full border border-white/15 px-4 py-3 min-h-[44px] text-white/80 hover:border-[#C30100] hover:text-white disabled:opacity-50">
        {t("everywhere")}
      </button>
    </div>
  );
}
