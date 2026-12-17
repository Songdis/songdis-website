"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AuthButton, FormError, OtpInput } from "@/components/auth/AuthPrimitives";
import { resendLoginCode, verifyLoginCode, type AuthSuccessResponse } from "@/lib/api/auth";

export default function LoginCodeStep({
  challenge,
  hint,
  onDone,
  onRestart,
}: {
  challenge: string;
  hint?: string | null;
  onDone: (data: AuthSuccessResponse) => void;
  onRestart: () => void;
}) {
  const t = useTranslations("auth.code");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || code.length !== 6) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await verifyLoginCode({ challenge, code });
    setBusy(false);
    if (res.status === 410) {
      onRestart();
      return;
    }
    if (res.error || !res.data?.token) {
      setCode("");
      setError(res.error ?? t("wrong"));
      return;
    }
    onDone(res.data);
  };

  const resend = async () => {
    setSending(true);
    setError(null);
    const res = await resendLoginCode(challenge);
    setSending(false);
    if (res.status === 410) {
      onRestart();
      return;
    }
    if (res.error) setError(res.error);
    else setNotice(t("resent"));
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="text-center">
        <h2 className="font-heading text-white uppercase text-lg mb-2">{t("title")}</h2>
        <p className="font-body text-white/60 text-sm">{t("subtitle", { email: hint ?? "" })}</p>
      </div>
      <FormError message={error} />
      <OtpInput value={code} onChange={setCode} />
      {notice && <p className="font-body text-emerald-400/80 text-xs text-center">{notice}</p>}
      <AuthButton type="submit" isLoading={busy} disabled={code.length !== 6}>
        {t("submit")}
      </AuthButton>
      <div className="flex items-center justify-between">
        <button type="button" onClick={onRestart} className="font-body text-white/50 text-xs hover:text-white inline-flex items-center min-h-[44px]">
          {t("back")}
        </button>
        <button type="button" onClick={resend} disabled={sending} className="font-body text-[#C30100] text-xs hover:text-red-400 inline-flex items-center min-h-[44px] disabled:opacity-50">
          {sending ? t("sending") : t("resend")}
        </button>
      </div>
    </form>
  );
}
