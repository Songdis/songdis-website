"use client";

import { useState } from "react";
import { resendLoginCode, verifyLoginCode } from "@/lib/api/auth";
import { Field, FormError, SubmitButton } from "./AuthShell";

export function EpkCodeStep({ challenge, hint, onDone, onRestart }: { challenge: string; hint?: string | null; onDone: () => void; onRestart: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (code.replace(/\D/g, "").length !== 6) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await verifyLoginCode({ challenge, code });
    setBusy(false);
    if (res.status === 410) return onRestart();
    if (res.error || !res.data?.token) {
      setCode("");
      setError(res.error ?? "That code is not right.");
      return;
    }
    onDone();
  };

  const resend = async () => {
    setError(null);
    const res = await resendLoginCode(challenge);
    if (res.status === 410) return onRestart();
    if (res.error) setError(res.error);
    else setNotice("We sent a new code.");
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="text-[15px] text-[#3A3A3A]">We sent a 6-digit code to {hint ?? "your email"}. Enter it to finish signing in.</p>
      <FormError message={error} />
      <Field label="Code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
      {notice && <p className="text-[14px] text-[#0038FF]">{notice}</p>}
      <SubmitButton busy={busy}>Sign in</SubmitButton>
      <div className="flex justify-between text-[14px]">
        <button type="button" onClick={onRestart} className="underline underline-offset-4">Back</button>
        <button type="button" onClick={resend} className="underline underline-offset-4">Send a new code</button>
      </div>
    </form>
  );
}
