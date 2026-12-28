"use client";

import { useCallback, useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import {
  getQuickDropOptions,
  createQuickDropCheckout,
  applyQuickDropCredit,
  rescheduleQuickDropCredit,
  type QuickDropOptions,
  type QuickDropCredit,
} from "@/lib/api/quickDrop";
import { openBachsOverlay, type BachsEvent } from "@/lib/bachs";
import { formatMoney } from "@/lib/api/billing";
import { useToast } from "@/components/ui/Toast";
import PayForMeSheet from "@/components/billing/PayForMeSheet";
import type { PayRequestInput } from "@/lib/api/payRequests";

interface QuickDropProps {
  onClose: () => void;
  /** Called once a Quick Drop is secured, with the date it applies to. */
  onActivated: (releaseDate: string) => void;
  /** Persists the in-progress release server-side and returns its draft id.
   *  Saving before payment is what stops a purchase being stranded. */
  saveDraft?: () => Promise<number | undefined>;
  releaseData: {
    releaseTitle: string;
    primaryArtist: string;
    uploadType: "Single" | "Album/EP";
    trackCount?: number;
  };
}

export default function QuickDropModal({ onClose, onActivated, saveDraft }: QuickDropProps) {
  const [options, setOptions] = useState<QuickDropOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [awaitingWebhook, setAwaitingWebhook] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** "Pay for me" request being prepared, if any. */
  const [payFor, setPayFor] = useState<PayRequestInput | null>(null);

  const { success, error: toastError, info } = useToast();
  const t = useTranslations("dashboard.upload.quickDrop");
  const format = useFormatter();
  const formatQuickDropDate = (iso: string) =>
    format.dateTime(new Date(`${iso}T00:00:00`), { weekday: "short", month: "short", day: "numeric" });

  const load = useCallback(async () => {
    const res = await getQuickDropOptions();

    if (res.data && !res.error) {
      setOptions(res.data);
      // Default to the earliest date they can actually have.
      setDate((prev) => prev || res.data!.min_date);
    } else {
      setError(res.error ?? t("unavailable"));
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /* An already-paid Quick Drop is spent instead of charging again. */
  const applyExistingCredit = async (credit: QuickDropCredit) => {
    setIsProcessing(true);
    setError(null);

    try {
      let target = credit;

      // The date they paid for has gone by; move it rather than lose it.
      if (credit.date_passed) {
        const moved = await rescheduleQuickDropCredit(credit.id, date || options!.min_date);

        if (moved.error || !moved.data) {
          setError(moved.error ?? t("moveFailed"));
          return;
        }

        target = moved.data;
      }

      const applied = await applyQuickDropCredit(target.id);

      if (applied.error) {
        setError(applied.error);
        return;
      }

      success(t("applied"), t("setFor", { date: formatQuickDropDate(target.release_date) }));
      onActivated(target.release_date);
      onClose();
    } finally {
      setIsProcessing(false);
    }
  };

  /** Ask someone else to pay this Quick Drop. The release is saved first, as for paying. */
  const handlePayForMe = async () => {
    if (!date) {
      setError(t("selectDate"));
      return;
    }
    setIsProcessing(true);
    setError(null);
    try {
      let draftId: number | undefined;
      if (saveDraft) {
        try {
          draftId = await saveDraft();
        } catch {
          info(t("headsUp"), t("draftSaveFailed"));
        }
      }
      setPayFor({ kind: "quick_drop", release_date: date, draft_id: draftId });
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePayment = async () => {
    if (!date) {
      setError(t("selectDate"));
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      // Save the release first. If anything goes wrong from here on, the work
      // is on the server and the credit can be applied to it later.
      let draftId: number | undefined;

      if (saveDraft) {
        try {
          draftId = await saveDraft();
        } catch {
          // A failed draft save is not fatal — the credit still lands on the
          // account — but warn, because recovery is smoother with a draft.
          info(t("headsUp"), t("draftSaveFailed"));
        }
      }

      const res = await createQuickDropCheckout({ release_date: date, draft_id: draftId });

      if (res.error || !res.data?.checkout_url) {
        setError(res.error ?? t("paymentStartFailed"));
        return;
      }

      const creditId = res.data.credit_id;
      const paidDate = res.data.release_date;

      // Overlay, not a redirect. The page never unloads, so the release being
      // built stays exactly where it is. This is the core of the old bug.
      await openBachsOverlay(res.data.checkout_url, (event: BachsEvent) => {
        switch (event.type) {
          case "checkout.completed":
            // Never fulfil here — the webhook is the source of truth.
            setAwaitingWebhook(true);
            pollForCredit(creditId, paidDate);
            break;

          case "checkout.failed":
            toastError(t("paymentFailed"), t("paymentFailedText"));
            break;

          case "checkout.expired":
            toastError(t("sessionExpired"), t("sessionExpiredText"));
            break;

          case "checkout.error":
            toastError(t("checkoutError"), String(event.data?.message ?? t("somethingWrong")));
            break;
        }
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : t("windowFailed"));
    } finally {
      setIsProcessing(false);
    }
  };

  /** Wait for the webhook to make the credit spendable, then apply it. */
  const pollForCredit = useCallback(
    (creditId: number, paidDate: string) => {
      let attempts = 0;

      const tick = async () => {
        attempts += 1;

        const res = await getQuickDropOptions();
        const credit = res.data?.credits.find((c) => c.id === creditId);

        if (credit) {
          const applied = await applyQuickDropCredit(credit.id);
          setAwaitingWebhook(false);

          if (!applied.error) {
            success(t("activated"), t("setFor", { date: formatQuickDropDate(paidDate) }));
            onActivated(paidDate);
            onClose();
            return;
          }
        }

        if (attempts >= 10) {
          setAwaitingWebhook(false);

          info(t("paymentReceived"), t("stillConfirming"));
          load();
          return;
        }

        setTimeout(tick, 2000);
      };

      setTimeout(tick, 2000);
    },
    [success, info, onActivated, onClose, load, t, formatQuickDropDate]
  );

  const credits = options?.credits ?? [];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4" onClick={onClose}>
      <div
        className="relative w-full max-w-[560px] rounded-2xl bg-[#1A0808] border border-white/[0.07] p-5 sm:p-8 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-5 end-5 text-white/40 hover:text-white transition-colors">
          <CloseIcon />
        </button>

        <div className="text-center mb-6">
          <h2 className="font-heading text-white uppercase text-xl tracking-wide">{t("title")}</h2>
          <p className="font-body text-white/50 text-sm mt-1">{t("subtitle")}</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <svg className="animate-spin" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#C30100" strokeWidth="2">
              <path d="M21 12a9 9 0 11-6.219-8.56" />
            </svg>
          </div>
        ) : !options?.available ? (
          <p className="font-body text-white/50 text-sm text-center py-10">
            {error ?? t("unavailableRetry")}
          </p>
        ) : (
          <>
            {/* Already paid — offer it before asking for money again. */}
            {credits.length > 0 && (
              <div className="border border-[#C30100]/40 bg-[#C30100]/[0.07] rounded-xl p-4 mb-5">
                <p className="font-body text-white text-sm font-semibold mb-1">
                  {t("haveCredit")}
                </p>
                <p className="font-body text-white/50 text-xs mb-3">
                  {credits[0].date_passed
                    ? t("creditPassed", { date: formatQuickDropDate(credits[0].release_date) })
                    : t("creditReady", { date: formatQuickDropDate(credits[0].release_date) })}
                </p>
                <button
                  onClick={() => applyExistingCredit(credits[0])}
                  disabled={isProcessing}
                  className="w-full font-heading text-white uppercase text-[10px] tracking-widest rounded-full border border-[#C30100] bg-[#C30100]/20 hover:bg-[#C30100] py-3 transition-all disabled:opacity-40 min-h-[44px]"
                >
                  {isProcessing ? t("applying") : t("useCredit")}
                </button>
              </div>
            )}

            {/* Info box */}
            <div className="border border-dashed border-[#C30100]/30 rounded-xl p-4 sm:p-5 mb-4 sm:mb-5">
              <p className="font-body text-white text-sm font-semibold mb-2 sm:mb-3">{t("releaseSooner")}</p>
              <p className="font-body text-white/50 text-xs mb-3 sm:mb-4">
                {t("skipWait")}
              </p>
              {[
                { label: t("priority"), desc: t("priorityText") },
                { label: t("timeSensitive"), desc: t("timeSensitiveText") },
              ].map((item) => (
                <div key={item.label} className="flex items-start gap-2 mb-2">
                  <svg className="text-[#C30100] shrink-0 mt-0.5" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <p className="font-body text-white/60 text-xs">
                    <span className="text-white font-medium">{item.label}</span> - {item.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="mb-4">
              <label className="font-body text-white/70 text-xs block mb-1.5">
                {t("selectDateLabel")}
              </label>
              <input
                type="date"
                value={date}
                min={options.min_date}
                max={options.max_date}
                onChange={(e) => {
                  const picked = e.target.value;
                  const day = picked ? new Date(picked + "T12:00:00").getDay() : -1;
                  if (day === 0 || day === 6) { setDate(""); setError(t("noWeekend")); return; }
                  setDate(picked); setError(null);
                }}
                className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm outline-none focus:border-[#C30100] transition-colors [color-scheme:dark]"
              />
              <p className="font-body text-white/30 text-xs mt-1">
                {t("dateRange", { from: formatQuickDropDate(options.min_date), to: formatQuickDropDate(options.max_date) })}
              </p>
              <div className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-4 py-3">
                <p className="font-body text-white/80 text-xs leading-relaxed">{t("weekdayRule")}</p>
                {options.notice && (
                  <p className="font-body text-amber-300 text-xs leading-relaxed mt-1.5">{t("afterHours", { date: formatQuickDropDate(options.min_date) })}</p>
                )}
              </div>
            </div>

            {error && (
              <p className="font-body text-[#C30100] text-xs mb-4 text-center">{error}</p>
            )}

            {awaitingWebhook && (
              <div className="mb-4 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-4 py-3 flex items-center gap-3">
                <svg className="animate-spin shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2">
                  <path d="M21 12a9 9 0 11-6.219-8.56" />
                </svg>
                <p className="font-body text-white text-xs">
                  {t("confirming")}
                </p>
              </div>
            )}

            {/* Fee */}
            <div className="bg-[#0E0808] rounded-xl p-3 sm:p-4 mb-3 sm:mb-4">
              <p className="font-body text-white/40 text-xs mb-1">{t("fee")}</p>
              <p className="font-heading text-white text-2xl sm:text-3xl font-bold">
                {options.amount !== null && options.currency
                  ? formatMoney(options.amount, options.currency)
                  : "—"}
              </p>
              <p className="font-body text-white/30 text-xs mt-1">
                {options.crypto ? t("methodsCrypto") : t("methods")}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={onClose}
                className="flex-1 font-heading text-white uppercase text-[10px] sm:text-xs tracking-widest rounded-full border border-white/20 py-3 sm:py-4 hover:border-white/40 transition-colors min-h-[44px]"
              >
                {t("cancel")}
              </button>
              <button
                onClick={handlePayment}
                disabled={!date || isProcessing || awaitingWebhook}
                className="flex-1 font-heading text-white uppercase text-[10px] sm:text-xs tracking-widest rounded-full border border-[#C30100] bg-[#C30100]/10 hover:bg-[#C30100] py-3 sm:py-4 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 min-h-[44px]"
              >
                {isProcessing && (
                  <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 12a9 9 0 11-6.219-8.56" />
                  </svg>
                )}
                {isProcessing
                  ? t("processing")
                  : options.amount !== null && options.currency
                    ? t("payAmount", { amount: formatMoney(options.amount, options.currency) })
                    : t("pay")}
              </button>
            </div>
            <button
              type="button"
              onClick={handlePayForMe}
              disabled={!date || isProcessing || awaitingWebhook}
              className="mt-3 w-full font-body text-xs text-white/50 hover:text-white underline underline-offset-2 disabled:opacity-40"
            >
              {t("askSomeone")}
            </button>
            {payFor && (
              <PayForMeSheet input={payFor} what="my Quick Drop release on SongDis" onClose={() => setPayFor(null)} />
            )}
          </>
        )}
      </div>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
