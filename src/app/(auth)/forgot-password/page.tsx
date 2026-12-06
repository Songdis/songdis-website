"use client";

import { useState } from "react";
import Link from "next/link";
import AuthLayout from "@/components/auth/AuthLayout";
import { AuthInput, AuthButton, FormError } from "@/components/auth/AuthPrimitives";
import { useForgotPassword } from "@/lib/hooks/useAuth";
import { useTranslations } from "next-intl";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const { mutate, isLoading, error } = useForgotPassword();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string>();

  // The reset arrives as a link in the email, not a code typed here, so the
  // page ends on a confirmation rather than sending anyone onward. It used to
  // redirect to the OTP screen, which waited for a code that is never sent.
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!email.trim()) {
      setEmailError(t("errors.emailRequired"));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailError(t("errors.emailInvalid"));
      return;
    }

    mutate({ email }, () => setSent(true));
  };

  if (sent) {
    return (
      <AuthLayout heroImage="guitar">
        <p className="font-heading text-[#C30100] uppercase text-xs tracking-[0.3em] mb-3">
          {t("forgot.sentEyebrow")}
        </p>

        <h1 className="font-heading text-white uppercase text-2xl sm:text-3xl leading-tight mb-6">
          {t("forgot.sentTitle")}
        </h1>

        <p className="font-body text-white/60 text-sm leading-relaxed mb-2">
          {t.rich("forgot.sentText", {
            email,
            b: (chunks) => <span className="text-white">{chunks}</span>,
          })}
        </p>

        <p className="font-body text-white/40 text-xs leading-relaxed mb-8">
          {t("forgot.sentHint")}
        </p>

        <div className="flex flex-col gap-3">
          <button
            onClick={() => setSent(false)}
            className="font-body text-[#C30100] text-sm hover:text-red-400 transition-colors self-start min-h-[44px] px-3 -ms-3"
          >
            {t("forgot.differentEmail")}
          </button>

          <Link
            href="/sign-in"
            className="inline-flex items-center gap-2 font-body text-white/60 text-sm hover:text-white transition-colors self-start min-h-[44px] px-3 -ms-3"
          >
            <ArrowLeftIcon />
            {t("backToSignIn")}
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout heroImage="guitar">
      <p className="font-heading text-[#C30100] uppercase text-xs tracking-[0.3em] mb-3">
        {t("forgot.eyebrow")}
      </p>

      <h1 className="font-heading text-white uppercase text-2xl sm:text-3xl leading-tight mb-8">
        {t("forgot.title")}
      </h1>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormError message={error} />
        <AuthInput
          label={t("emailLabel")}
          type="email"
          placeholder={t("emailPlaceholder")}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setEmailError(undefined);
          }}
          error={emailError}
          autoComplete="email"
        />
        <div className="mt-2">
          <AuthButton type="submit" isLoading={isLoading}>
            {t("forgot.submit")}
          </AuthButton>
        </div>

        <div className="flex justify-center">
          <Link
            href="/sign-in"
            className="inline-flex items-center gap-2 font-body text-[#C30100] text-sm hover:text-red-400 transition-colors min-h-[44px] px-3"
          >
            <ArrowLeftIcon />
            {t("backToSignIn")}
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}

const ArrowLeftIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </svg>
);