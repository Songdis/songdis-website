"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AuthLayout from "@/components/auth/AuthLayout";
import { OtpInput, AuthButton, FormError } from "@/components/auth/AuthPrimitives";
import { useVerifyOtp, useResendOtp } from "@/lib/hooks/useAuth";
import { useTranslations } from "next-intl";

const RESEND_COOLDOWN = 60;

function VerifyEmailForm() {
  const t = useTranslations("auth");
  const router = useRouter();
  const params = useSearchParams();

  const email = params.get("email") ?? "";
  const flow = params.get("flow") ?? "signup";

  const { mutate: verify, isLoading, error } = useVerifyOtp();
  const { isLoading: resendLoading, error: resendError, trigger: resend } = useResendOtp();

  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string>();
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) {
      setOtpError(t("errors.codeIncomplete"));
      return;
    }
    setOtpError(undefined);
    verify({ email, otp }, () => {
      if (flow === "reset") {
        router.push(`/reset-password?email=${encodeURIComponent(email)}&otp=${otp}`);
      } else {
        router.push("/sign-in?verified=true");
      }
    });
  };

  const handleResend = useCallback(() => {
    resend(email, () => setCooldown(RESEND_COOLDOWN));
  }, [email, resend]);

  return (
    <AuthLayout heroImage="guitar">
      <p className="font-heading text-[#C30100] uppercase text-xs tracking-[0.3em] mb-3">
        {t("verify.eyebrow")}
      </p>

      <h1 className="font-heading text-white uppercase text-2xl sm:text-3xl leading-tight mb-4">
        {t("verify.title")}
      </h1>

      <p className="font-body text-white/60 text-sm leading-relaxed mb-8 max-w-xs">
        {t.rich("verify.text", {
          email: email || t("verify.yourEmail"),
          b: (chunks) => <span className="text-white">{chunks}</span>,
        })}
      </p>

      <form onSubmit={handleVerify} noValidate className="flex flex-col gap-6">
        <FormError message={error ?? resendError} />

        <OtpInput
          value={otp}
          onChange={(val) => {
            setOtp(val);
            setOtpError(undefined);
          }}
          error={otpError}
        />

        <AuthButton type="submit" isLoading={isLoading}>
          {t("verify.submit")}
        </AuthButton>

        <p className="font-body text-white/50 text-sm text-center">
          {t("verify.noCode")}{" "}
          {cooldown > 0 ? (
            <span className="text-white/30">{t("verify.resendIn", { seconds: cooldown })}</span>
          ) : (
            <button
              type="button"
              onClick={handleResend}
              disabled={resendLoading}
              className="text-[#C30100] hover:text-red-400 transition-colors disabled:opacity-50"
            >
              {resendLoading ? t("verify.sending") : t("verify.resend")}
            </button>
          )}
        </p>

        <div className="flex justify-center">
          <Link
            href="/sign-in"
            className="inline-flex items-center gap-2 font-body text-[#C30100] text-sm hover:text-red-400 transition-colors"
          >
            <ArrowLeftIcon />
            {t("backToSignIn")}
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailForm />
    </Suspense>
  );
}

const ArrowLeftIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </svg>
);