"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getPayoutStatus,
  verifyIdentity,
  savePayoutAccount,
  confirmPayoutAccountChange,
  isOtpChallenge,
  type PayoutOtpChallenge,
  type PayoutStatus,
} from "@/lib/api/payout";
import { useBanks } from "@/lib/hooks/useEarnings";
import { Sheet } from "@/components/ui/Sheet";
import BankSelect from "./BankSelect";
import { useTranslations } from "next-intl";


function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export default function PayoutAccountCard({
  onStatusChange,
}: {
  onStatusChange?: (status: PayoutStatus) => void;
} = {}) {
  const t = useTranslations("dashboard.earnings.payout");
  const [status, setStatus] = useState<PayoutStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const notify = useRef(onStatusChange);
  notify.current = onStatusChange;

  const publish = useCallback((next: PayoutStatus) => {
    setStatus(next);
    notify.current?.(next);
  }, []);
  const [mode, setMode] = useState<"idle" | "verify" | "account">("idle");
  const [challenge, setChallenge] = useState<PayoutOtpChallenge | null>(null);

  const cancelChange = useCallback(() => {
    setChallenge(null);
    setMode("idle");
  }, []);


  const load = useCallback(async (): Promise<void> => {
    const res = await getPayoutStatus();

    if (!res.error && res.data) {
      publish(res.data);
    }

    setLoading(false);
  }, [publish]);

  useEffect(() => {
    let cancelled = false;

    getPayoutStatus().then((res) => {
      if (cancelled) return;

      if (res.error) {
        console.warn(
          "[payout] Could not load verification status:",
          res.error,
          "— if this is a 500, the identity_verifications and payout_accounts " +
          "migrations may not have run on this environment."
        );
      } else if (res.data) {
        publish(res.data);
      }

      setLoading(false);
    });

    return () => { cancelled = true; };
  }, [publish]);

  if (loading || !status) return null;

  if (!status.provider_ready && !status.identity_verified) return null;

  return (
    <div id="payout-account" className="scroll-mt-24 rounded-2xl border border-white/[0.06] bg-[#180F0F] p-5 mb-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <p className="font-heading text-white uppercase text-sm tracking-wide">
            {t("title")}
          </p>
          <p className="font-body text-white/40 text-xs mt-1">
            {t("subtitle")}
          </p>
        </div>

        {status.identity_verified && (
          <span className="font-body text-[11px] rounded-full px-3 py-1 bg-green-500/15 text-green-400 border border-green-500/25">
            {t("identityVerified")}
          </span>
        )}
      </div>

      <IdleView status={status} onVerify={() => setMode("verify")} onAccount={() => setMode("account")} />

      <Sheet
        open={mode === "verify"}
        onClose={() => setMode("idle")}
        title={t("verifyTitle")}
        subtitle={t("verifySubtitle")}
      >
        <VerifyIdentityPanel
          onDone={() => { setMode("account"); load(); }}
          onCancel={() => setMode("idle")}
        />
      </Sheet>

      <Sheet
        open={mode === "account" && !challenge}
        onClose={() => setMode("idle")}
        title={status.account ? t("changeTitle") : t("addTitle")}
        subtitle={
          status.account
            ? t("changeSubtitle")
            : t("addSubtitle")
        }
      >
        <AccountPanel
          isChange={Boolean(status.account)}
          onChallenge={setChallenge}
          onDone={() => { setMode("idle"); load(); }}
          onCancel={() => setMode("idle")}
        />
      </Sheet>

      <Sheet
        open={Boolean(challenge)}
        onClose={cancelChange}
        title={t("codeTitle")}
        subtitle={
          challenge
            ? t("codeSubtitle", { to: challenge.sent_to })
            : undefined
        }
      >
        {challenge && (
          <OtpStep
            challenge={challenge}
            onDone={() => { setChallenge(null); setMode("idle"); load(); }}
            onCancel={cancelChange}
          />
        )}
      </Sheet>
    </div>
  );
}

function IdleView({
  status,
  onVerify,
  onAccount,
}: {
  status: PayoutStatus;
  onVerify: () => void;
  onAccount: () => void;
}) {
  const t = useTranslations("dashboard.earnings.payout");

  if (!status.identity_verified) {
    return (
      <div>
        <p className="font-body text-white/60 text-sm leading-relaxed mb-4">
          {status.enforced
            ? t("idle.enforced")
            : t("idle.notEnforced")}
        </p>

        <button
          onClick={onVerify}
          className="font-body text-xs text-white bg-[#C30100] rounded-full px-5 py-2.5 hover:bg-[#a80000] transition-colors min-h-[44px]"
        >
          {status.enforced ? t("idle.verifyToWithdraw") : t("idle.verifyMe")}
        </button>
      </div>
    );
  }

  if (status.pending_review) {
    return (
      <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-4">
        <p className="font-body text-white text-sm font-medium mb-1">
          {status.pending_review.account_name}
        </p>
        <p className="font-body text-white/55 text-xs leading-relaxed">
          {t("idle.businessReview")}
        </p>
      </div>
    );
  }

  if (!status.account) {
    return (
      <div>
        <p className="font-body text-white/60 text-sm leading-relaxed mb-4">
          {t("idle.addText")}
        </p>
        <button
          onClick={onAccount}
          className="font-body text-xs text-white bg-[#C30100] rounded-full px-5 py-2.5 hover:bg-[#a80000] transition-colors min-h-[44px]"
        >
          {t("addTitle")}
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="rounded-xl bg-[#0E0808] border border-white/[0.06] p-4 mb-3">
        <p className="font-body text-white text-sm font-medium">
          {status.account.account_name}
        </p>
        <p className="font-mono text-white/50 text-xs mt-1">
          {status.account.bank_name ?? t("bank")} · {status.account.account_number}
        </p>
      </div>

      <button
        onClick={onAccount}
        className="font-body text-white/40 text-[11px] hover:text-[#C30100] transition-colors min-h-[40px]"
      >
        {t("idle.changeAccount")}
      </button>
    </div>
  );
}

function VerifyIdentityPanel({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const t = useTranslations("dashboard.earnings.payout");
  const [front, setFront] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const pick = async (file: File) => {
    setError(null);

    if (file.size > MAX_UPLOAD_BYTES) {
      setError(t("errors.tooLarge"));
      return;
    }

    try {
      setFront(await toBase64(file));
    } catch {
      setError(t("errors.unreadableTryAnother"));
    }
  };

  const submit = async () => {
    if (!front) return;

    setBusy(true);
    setError(null);

    const res = await verifyIdentity({ document_front: front });

    setBusy(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    onDone();
  };

  return (
    <div>
      <p className="font-body text-white/60 text-sm leading-relaxed mb-1">
        {t("verify.text")}
      </p>
      <p className="font-body text-white/35 text-xs leading-relaxed mb-4">
        {t("verify.privacy")}
      </p>

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); }}
      />

      <button
        onClick={() => fileRef.current?.click()}
        className="w-full border-2 border-dashed border-[#C30100]/40 rounded-xl py-6 mb-3 font-body text-white/50 text-sm hover:border-[#C30100]/70 transition-colors"
      >
        {front ? t("verify.selected") : t("verify.choose")}
      </button>

      {error && <p className="font-body text-[#ff6b6b] text-xs mb-3">{error}</p>}

      <div className="flex gap-2">
        <button
          onClick={onCancel}
          disabled={busy}
          className="font-body text-xs text-white border border-white/20 rounded-full px-5 py-2.5 hover:border-white/40 transition-colors min-h-[44px] disabled:opacity-40"
        >
          {t("cancel")}
        </button>
        <button
          onClick={submit}
          disabled={!front || busy}
          className="font-body text-xs text-white bg-[#C30100] rounded-full px-5 py-2.5 hover:bg-[#a80000] transition-colors min-h-[44px] disabled:opacity-30"
        >
          {busy ? t("checking") : t("verify.submit")}
        </button>
      </div>
    </div>
  );
}

function AccountPanel({
  isChange,
  onChallenge,
  onDone,
  onCancel,
}: {
  isChange: boolean;
  onChallenge: (challenge: PayoutOtpChallenge) => void;
  onDone: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations("dashboard.earnings.payout");
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountType, setAccountType] = useState<"personal" | "business">("personal");
  const [selfie, setSelfie] = useState<string | null>(null);
  const [document, setDocument] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selfieRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const { banks, isLoading: banksLoading } = useBanks("NGN");

  const read = async (file: File, set: (v: string) => void) => {
    setError(null);

    if (file.size > MAX_UPLOAD_BYTES) {
      setError(t("errors.tooLarge"));
      return;
    }

    try {
      set(await toBase64(file));
    } catch {
      setError(t("errors.unreadable"));
    }
  };

  const submit = async () => {
    setBusy(true);
    setError(null);

    const res = await savePayoutAccount({
      bank_code: bankCode,
      bank_name: banks.find((b) => b.code === bankCode)?.name,
      account_number: accountNumber.trim(),
      account_type: accountType,
      ...(isChange ? { selfie: selfie ?? "", document_front: document ?? "" } : {}),
    });

    setBusy(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    if (isOtpChallenge(res.data)) {
      onChallenge(res.data);
      return;
    }

    onDone();
  };

  const ready =
    bankCode !== "" &&
    /^[0-9]{10}$/.test(accountNumber.trim()) &&
    (!isChange || (Boolean(selfie) && Boolean(document)));

  return (
    <div className="flex flex-col gap-3">
      {isChange && (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-3">
          <p className="font-body text-white/70 text-xs leading-relaxed">
            {t("account.changeNotice")}
          </p>
        </div>
      )}

      <BankSelect
        banks={banks}
        value={bankCode}
        onChange={setBankCode}
        isLoading={banksLoading}
      />

      <Field
        label={t("account.number")}
        value={accountNumber}
        onChange={(v) => setAccountNumber(v.replace(/[^0-9]/g, "").slice(0, 10))}
        placeholder="0123456789"
        inputMode="numeric"
      />

      <div>
        <label className="block font-body text-white/40 text-[11px] mb-1.5">
          {t("account.type")}
        </label>
        <select
          value={accountType}
          onChange={(e) => setAccountType(e.target.value as "personal" | "business")}
          className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm outline-none focus:border-[#C30100] transition-colors"
        >
          <option value="personal">{t("account.personal")}</option>
          <option value="business">{t("account.business")}</option>
        </select>
        {accountType === "business" && (
          <p className="font-body text-white/35 text-[11px] mt-1.5 leading-relaxed">
            {t("account.businessHint")}
          </p>
        )}
      </div>

      {isChange && (
        <>
          <input ref={docRef} type="file" accept="image/jpeg,image/png" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f, setDocument); }} />
          <input ref={selfieRef} type="file" accept="image/jpeg,image/png" capture="user" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f, setSelfie); }} />

          <button
            onClick={() => docRef.current?.click()}
            className="w-full border border-dashed border-white/20 rounded-xl py-3 font-body text-white/50 text-xs hover:border-white/40 transition-colors min-h-[44px]"
          >
            {document ? t("account.idSelected") : t("account.uploadIdAgain")}
          </button>

          <button
            onClick={() => selfieRef.current?.click()}
            className="w-full border border-dashed border-white/20 rounded-xl py-3 font-body text-white/50 text-xs hover:border-white/40 transition-colors min-h-[44px]"
          >
            {selfie ? t("account.selfieTaken") : t("account.takeSelfie")}
          </button>
        </>
      )}

      {error && <p className="font-body text-[#ff6b6b] text-xs leading-relaxed">{error}</p>}

      <div className="flex gap-2 mt-1">
        <button
          onClick={onCancel}
          disabled={busy}
          className="font-body text-xs text-white border border-white/20 rounded-full px-5 py-2.5 hover:border-white/40 transition-colors min-h-[44px] disabled:opacity-40"
        >
          {t("cancel")}
        </button>
        <button
          onClick={submit}
          disabled={!ready || busy}
          className="font-body text-xs text-white bg-[#C30100] rounded-full px-5 py-2.5 hover:bg-[#a80000] transition-colors min-h-[44px] disabled:opacity-30"
        >
          {busy ? t("checking") : isChange ? t("idle.changeAccount") : t("account.add")}
        </button>
      </div>
    </div>
  );
}


function OtpStep({
  challenge,
  onDone,
  onCancel,
}: {
  challenge: PayoutOtpChallenge;
  onDone: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations("dashboard.earnings.payout");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);

    const res = await confirmPayoutAccountChange(code.trim());

    setBusy(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    onDone();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-white/[0.08] bg-[#0E0808] px-4 py-3">
        <p className="font-body text-white/35 text-[10px] uppercase tracking-[0.12em]">
          {t("otp.movingTo")}
        </p>
        <p className="font-body text-white text-sm font-medium mt-1">
          {challenge.account_preview.account_name}
        </p>
        <p className="font-body text-white/50 text-xs mt-0.5">
          {challenge.account_preview.bank_name} ·{" "}
          {challenge.account_preview.account_number_masked}
        </p>
      </div>

      <input
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="000000"
        aria-label={t("otp.aria")}
        className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-center text-2xl tracking-[0.5em] outline-none focus:border-[#C30100] transition-colors"
      />

      {error && (
        <p className="font-body text-[#ff6b6b] text-xs leading-relaxed">{error}</p>
      )}

      <div className="flex gap-2">
        <button
          onClick={onCancel}
          disabled={busy}
          className="font-body text-xs text-white border border-white/20 rounded-full px-5 py-2.5 hover:border-white/40 transition-colors min-h-[44px] disabled:opacity-40"
        >
          {t("otp.cancel")}
        </button>
        <button
          onClick={submit}
          disabled={code.length !== 6 || busy}
          className="font-body text-xs text-white bg-[#C30100] rounded-full px-5 py-2.5 hover:bg-[#a80000] transition-colors min-h-[44px] disabled:opacity-30"
        >
          {busy ? t("otp.confirming") : t("otp.confirm")}
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  inputMode?: "numeric" | "text";
}) {
  return (
    <div>
      <label className="block font-body text-white/40 text-[11px] mb-1.5">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode={inputMode}
        className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/20 outline-none focus:border-[#C30100] transition-colors"
      />
    </div>
  );
}
