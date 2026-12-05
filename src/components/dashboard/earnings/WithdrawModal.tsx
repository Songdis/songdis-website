"use client";

import { useState, useEffect, useRef } from "react";
import { useWithdrawal, useBanks, useWithdrawalConfig } from "@/lib/hooks/useEarnings";
import { getPayoutStatus, type PayoutStatus } from "@/lib/api/payout";
import { getBalance, pauseFromBalance, WITHDRAWALS_PAUSED_FALLBACK, type BalanceData } from "@/lib/api/earnings";
import { useLocale, useTranslations } from "next-intl";
import BankSelect from "./BankSelect";

type Step = "amount" | "otp" | "done";

interface Props {
  availableBalance: number;
  pausedMessage?: string | null;
  onPaused?: (message: string) => void;
  onClose: () => void;
  onSuccess: () => void;
}

/** Currencies in the dropdown. Only `live` ones actually pay out; the rest are display only. */
const PAYOUT_CURRENCIES = [
  { code: "NGN", name: "Nigerian Naira", live: true },
  { code: "USD", name: "US Dollar", live: false },
  { code: "GBP", name: "British Pound", live: false },
  { code: "EUR", name: "Euro", live: false },
  { code: "GHS", name: "Ghanaian Cedi", live: false },
  { code: "KES", name: "Kenyan Shilling", live: false },
  { code: "ZAR", name: "South African Rand", live: false },
  { code: "UGX", name: "Ugandan Shilling", live: false },
  { code: "TZS", name: "Tanzanian Shilling", live: false },
  { code: "XOF", name: "West African CFA Franc", live: false },
  { code: "XAF", name: "Central African CFA Franc", live: false },
  { code: "CAD", name: "Canadian Dollar", live: false },
] as const;

function currencyName(locale: string, code: string, fallback: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "currency", fallback: "none" }).of(code) ?? fallback;
  } catch {
    return fallback;
  }
}

export default function WithdrawModal({
  availableBalance,
  pausedMessage: pausedFromPage = null,
  onPaused,
  onClose,
  onSuccess,
}: Props) {
  const t = useTranslations("dashboard.earnings");
  const locale = useLocale();
  const [step, setStep] = useState<Step>("amount");
  const [amount, setAmount] = useState("");
  const currency = "NGN";
  // What the dropdown shows. Display only: payouts are always in `currency`.
  const [shownCurrency, setShownCurrency] = useState<string>(currency);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [otp, setOtp] = useState("");

  const { config } = useWithdrawalConfig();

  const {
    preview, fetchPreview, clearPreview, isLoadingPreview, previewError,
    fetchOtp, isLoadingOtp, otpError,
    withdraw, isLoadingWithdraw, withdrawError,
    accountName, verifyBankAccount, isVerifying,
    pausedMessage: pausedFromServer,
  } = useWithdrawal();

  const { banks, isLoading: banksLoading } = useBanks(currency);

  const [pausedOnOpen, setPausedOnOpen] = useState<string | null>(null);
  const paused = pausedFromServer ?? pausedOnOpen ?? pausedFromPage;
  const pausedText = paused === WITHDRAWALS_PAUSED_FALLBACK ? t("paused.fallback") : paused;

  useEffect(() => {
    let cancelled = false;

    getBalance().then((res) => {
      if (cancelled || res.error) return;
      const raw = res.data as Record<string, unknown> | null;
      const data = (raw?.data as BalanceData) ?? (raw as BalanceData | null);
      const message = pauseFromBalance(data);
      if (message) setPausedOnOpen(message);
    });

    return () => { cancelled = true; };
  }, []);

  const reportedPause = useRef<string | null>(null);
  const pauseRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!paused || reportedPause.current === paused) return;
    reportedPause.current = paused;
    onPaused?.(paused);
    pauseRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [paused, onPaused]);

 
  const [payout, setPayout] = useState<PayoutStatus | null>(null);
  const [payoutChecked, setPayoutChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getPayoutStatus().then((res) => {
      if (cancelled) return;
      if (!res.error && res.data) setPayout(res.data);
      setPayoutChecked(true);
    });

    return () => { cancelled = true; };
  }, []);

  const blockedByIdentity = payout !== null && !payout.account;
  const savedAccount = payout?.account ?? null;

  useEffect(() => {
    if (bankCode && accountNumber.length === 10) {
      verifyBankAccount(bankCode, accountNumber);
    }
  }, [bankCode, accountNumber, verifyBankAccount]);

  const amountNum = parseFloat(amount) || 0;
  const minimumUsd = config?.min_withdrawal_usd ?? 50;
  const belowMinimum = amountNum > 0 && amountNum < minimumUsd;

  const [nowMs, setNowMs] = useState(() => Date.now());

  /*
   * The server locks the rate for ten minutes. Showing that countdown is the honest
   * version of the promise: when it reaches zero the quote is dead and the artist
   * previews again rather than confirming a number that will be refused.
   */
  useEffect(() => {
    if (!preview?.expires_at) return;

    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [preview]);

  const secondsLeft = preview?.expires_at
    ? Math.max(0, Math.floor((new Date(preview.expires_at).getTime() - nowMs) / 1000))
    : null;

  const quoteExpired = preview !== null && secondsLeft === 0;

  const destinationReady = savedAccount
    ? true
    : payoutChecked && Boolean(bankCode) && accountNumber.length === 10;

  const destinationName = savedAccount?.account_name ?? accountName;

  const handlePreview = async () => {
    if (!amountNum || !destinationReady) return;
    await fetchPreview(amountNum, currency);
    setNowMs(Date.now());
  };

  const handleSendOtp = async () => {
    if (!preview?.quote_reference || quoteExpired) return;
    await fetchOtp(amountNum, currency, preview.quote_reference, () => setStep("otp"));
  };

  const handleWithdraw = async () => {
    await withdraw(
      {
        otp_code: otp,
        amount_usd: amountNum,
        target_currency: currency,
        quote_reference: preview?.quote_reference,
        payout_method: "bank_transfer",
        bank_code: savedAccount?.bank_code ?? bankCode,
        account_number: savedAccount?.account_number ?? accountNumber,
        account_name: destinationName ?? "",
        country: "NG",
      },
      onSuccess
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6">
      <div aria-hidden className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-[620px] rounded-2xl bg-[#1A0808] border border-white/[0.07] max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} className="absolute top-4 right-4 text-white/40 hover:text-white transition-colors z-10">
          <CloseIcon />
        </button>

        <div className="p-7">
          <h2 className="font-heading text-white uppercase text-xl tracking-wide text-center mb-1">
            {t("withdrawFunds")}
          </h2>
          <p className="font-body text-white/40 text-xs text-center mb-6">
            {t.rich("withdraw.available", { amount: `$${availableBalance.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, b: (c) => <span className="text-white font-semibold">{c}</span> })}
          </p>

          {paused && (
            <div ref={pauseRef} role="status" className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-5">
              <div className="flex items-start gap-3">
                <span aria-hidden className="text-amber-400 shrink-0 mt-0.5">
                  <PauseNoticeIcon />
                </span>
                <div className="min-w-0">
                  <p className="font-body text-white text-sm font-medium mb-1.5">
                    {t("paused.title")}
                  </p>
                  <p className="font-body text-white/70 text-xs leading-relaxed">
                    {pausedText}
                  </p>
                  <p className="font-body text-white/40 text-[11px] leading-relaxed mt-2">
                    {t("withdraw.nothingSent")}
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-full sm:w-auto mt-4 font-body text-xs text-white border border-white/20 rounded-full px-5 py-2.5 hover:border-white/40 transition-colors min-h-[44px]"
              >
                {t("withdraw.close")}
              </button>
            </div>
          )}

          {!paused && blockedByIdentity && (
            <div className="rounded-xl border border-[#C30100]/30 bg-[#C30100]/[0.07] p-5 text-center">
              <p className="font-body text-white text-sm font-medium mb-2">
                {payout?.identity_verified
                  ? t("withdraw.addAccountFirst")
                  : t("withdraw.verifyFirst")}
              </p>
              <p className="font-body text-white/55 text-xs leading-relaxed mb-4">
                {payout?.pending_review
                  ? t("withdraw.pendingReview")
                  : payout?.identity_verified
                    ? t("withdraw.addAccountText")
                    : t("withdraw.verifyText")}
              </p>
              <button
                onClick={onClose}
                className="font-body text-xs text-white bg-[#C30100] rounded-full px-5 py-2.5 hover:bg-[#a80000] transition-colors min-h-[44px]"
              >
                {t("withdraw.takeMeThere")}
              </button>
            </div>
          )}

          {!paused && !blockedByIdentity && step === "amount" && (
            <div className="flex flex-col gap-4">

              {/* Amount */}
              <Field label={t("withdraw.amountUsd")}>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => { setAmount(e.target.value); clearPreview(); }}
                  placeholder={t("withdraw.enterAmount")}
                  className={inputCls}
                />
              </Field>

              <Field label={t("withdraw.targetCurrency")}>
                {/* Every currency can be picked (for demos), but payouts still go out in NGN:
                    the request always sends `currency`, never this display choice. */}
                <div className="relative">
                  <select value={shownCurrency} onChange={(e) => setShownCurrency(e.target.value)} className={`${inputCls} appearance-none pr-10 cursor-pointer`} aria-label={t("withdraw.targetCurrency")}>
                    {PAYOUT_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code} className="bg-[#0E0808]">
                        {currencyName(locale, c.code, c.name)} ({c.code})
                      </option>
                    ))}
                  </select>
                  <svg className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-white/40" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><polyline points="6 9 12 15 18 9" /></svg>
                </div>
              </Field>

              {savedAccount ? (
                <Field label={t("withdraw.paidInto")}>
                  <div className="rounded-xl border border-white/[0.08] bg-[#0E0808] px-4 py-3">
                    <p className="font-body text-white text-sm font-medium">
                      {savedAccount.account_name}
                    </p>
                    <p className="font-body text-white/50 text-xs mt-0.5">
                      {savedAccount.bank_name} · ••••{savedAccount.account_number.slice(-4)}
                    </p>
                  </div>
                  <p className="font-body text-white/30 text-[11px] mt-1.5">
                    {t("withdraw.changeHint")}
                  </p>
                </Field>
              ) : !payoutChecked ? (
                <div className="h-[92px] rounded-xl border border-white/[0.06] bg-[#0E0808] animate-pulse" aria-hidden />
              ) : (
                <>
                  <BankSelect
                    banks={banks}
                    value={bankCode}
                    onChange={setBankCode}
                    isLoading={banksLoading}
                  />

                  {/* Account number */}
                  <Field label={t("withdraw.accountNumber")}>
                    <input
                      type="text"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder={t("withdraw.accountNumberPlaceholder")}
                      className={inputCls}
                    />
                    {isVerifying && <p className="font-body text-white/30 text-xs mt-1">{t("withdraw.verifyingAccount")}</p>}
                    {accountName && (
                      <p className="font-body text-green-400 text-xs mt-1">{accountName}</p>
                    )}
                  </Field>
                </>
              )}

              {/* Preview button */}
              <button
                onClick={handlePreview}
                disabled={!amountNum || belowMinimum || !destinationReady || isLoadingPreview}
                className="w-full font-heading text-white uppercase text-xs tracking-widest rounded-full border border-white/20 py-3 hover:border-white/40 transition-colors disabled:opacity-40"
              >
                {isLoadingPreview ? t("withdraw.loadingPreview") : t("withdraw.preview")}
              </button>

              {belowMinimum && (
                <p className="font-body text-[#C30100] text-xs text-center">
                  {t("withdraw.minimum", { amount: `$${minimumUsd.toLocaleString("en-US", { minimumFractionDigits: 2 })}` })}
                </p>
              )}

              {previewError && <p className="font-body text-[#C30100] text-xs text-center">{previewError}</p>}

              {/* Preview breakdown */}
              {preview && (
                <div className="rounded-xl border border-white/[0.06] bg-[#0E0808] p-4 flex flex-col gap-2">
                  {(() => {
                    const money = (n?: number) =>
                      typeof n === "number" ? n.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "—";
                    const cur = preview.target_currency ?? currency;

                    const rows: { label: string; value: string; muted?: boolean }[] = [
                      { label: t("withdraw.rows.amount"), value: `$${money(preview.amount_usd)}` },
                      {
                        label: t("withdraw.rows.conversionFee", { pct: money(preview.conversion_fee_percentage) }),
                        value: `-$${money(preview.conversion_fee_usd)}`,
                      },
                      {
                        label: t("withdraw.rows.exchangeRate"),
                        value: `1 USD = ${money(preview.exchange_rate)} ${cur}`,
                      },
                      {
                        label: t("withdraw.rows.convertedAmount"),
                        value: `${money(preview.estimated_amount)} ${cur}`,
                      },
                    ];


                    if ((preview.transfer_fee_vat ?? 0) > 0) {
                      rows.push(
                        {
                          label: t("withdraw.rows.transferFee"),
                          value: `-${money(preview.transfer_fee_base)} ${cur}`,
                        },
                        {
                          label: t("withdraw.rows.vat", { rate: String(preview.transfer_fee_vat_rate) }),
                          value: `-${money(preview.transfer_fee_vat)} ${cur}`,
                          muted: true,
                        },
                        {
                          label: t("withdraw.rows.transferFeeTotal"),
                          value: `-${money(preview.transfer_fee_local)} ${cur}`,
                        },
                      );
                    } else {
                      rows.push({
                        label: t("withdraw.rows.transferFee"),
                        value: `-${money(preview.transfer_fee_local)} ${cur}`,
                      });
                    }

                    return rows.map(({ label, value, muted }) => (
                      <div key={label} className="flex items-center justify-between">
                        <p className={muted ? "font-body text-white/35 text-[11px] pl-3" : "font-body text-white/50 text-xs"}>
                          {label}
                        </p>
                        <p className={muted ? "font-body text-white/60 text-[11px]" : "font-body text-white text-xs font-medium"}>
                          {value}
                        </p>
                      </div>
                    ));
                  })()}
                  <div className="border-t border-white/[0.06] pt-2 flex items-center justify-between">
                    <p className="font-body text-white/70 text-xs font-semibold">{t("withdraw.youReceive")}</p>
                    <p className="font-heading text-green-400 text-sm font-bold">
                      ₦{typeof preview.estimated_amount_after_transfer_fee === "number"
                        ? preview.estimated_amount_after_transfer_fee.toLocaleString(undefined, { maximumFractionDigits: 2 })
                        : "—"}
                    </p>
                  </div>
                  {secondsLeft !== null && (
                    <p className={`font-body text-[11px] text-center pt-1 ${quoteExpired ? "text-[#C30100]" : "text-white/35"}`}>
                      {quoteExpired
                        ? t("withdraw.quoteExpired")
                        : t("withdraw.rateLocked", { time: `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}` })}
                    </p>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 mt-2">
                <button onClick={onClose} className="flex-1 font-heading text-white uppercase text-xs tracking-widest rounded-full border border-white/20 py-3.5 hover:border-white/40 transition-colors">
                  {t("withdraw.cancel")}
                </button>
                <button
                  onClick={handleSendOtp}
                  disabled={!preview || quoteExpired || isLoadingOtp || !destinationName}
                  className="flex-1 font-heading text-white uppercase text-xs tracking-widest rounded-full border border-[#C30100] bg-[#C30100]/10 hover:bg-[#C30100] py-3.5 transition-all disabled:opacity-40"
                >
                  {isLoadingOtp ? t("withdraw.sendingOtp") : t("withdraw.continue")}
                </button>
              </div>
              {otpError && <p className="font-body text-[#C30100] text-xs text-center">{otpError}</p>}
            </div>
          )}

          {!paused && step === "otp" && (
            <div className="flex flex-col gap-4">
              <p className="font-body text-white/60 text-sm text-center leading-relaxed">
                {t("withdraw.otpText")}
              </p>

              <Field label={t("withdraw.otpCode")}>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder={t("withdraw.otpPlaceholder")}
                  className={inputCls}
                />
              </Field>

              {withdrawError && <p className="font-body text-[#C30100] text-xs text-center">{withdrawError}</p>}

              <div className="flex gap-3 mt-2">
                <button onClick={() => setStep("amount")} className="flex-1 font-heading text-white uppercase text-xs tracking-widest rounded-full border border-white/20 py-3.5 hover:border-white/40 transition-colors">
                  {t("withdraw.back")}
                </button>
                <button
                  onClick={handleWithdraw}
                  disabled={otp.length < 6 || isLoadingWithdraw}
                  className="flex-1 font-heading text-white uppercase text-xs tracking-widest rounded-full border border-[#C30100] bg-[#C30100]/10 hover:bg-[#C30100] py-3.5 transition-all disabled:opacity-40"
                >
                  {isLoadingWithdraw ? t("withdraw.processing") : t("withdraw.confirm")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="font-body text-white/70 text-xs">{label}</label>
      {children}
    </div>
  );
}

const inputCls = "w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors";

function PauseNoticeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" />
      <line x1="10" y1="9" x2="10" y2="15" />
      <line x1="14" y1="9" x2="14" y2="15" />
    </svg>
  );
}

function CloseIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
}