"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import AuthLayout from "@/components/auth/AuthLayout";
import {
  AuthInput,
  PasswordInput,
  AuthButton,
  FormError,
} from "@/components/auth/AuthPrimitives";
import { useSignUp, useGoogleSignIn } from "@/lib/hooks/useAuth";
import { trackSignUp } from "@/lib/analytics/meta";
import { GoogleIcon } from "@/components/auth/GoogleIcon";
import { checkSignupCode, type SignupCodeCheck } from "@/lib/api/auth";
import { savePromo, savedPromo } from "@/lib/billing/promoCapture";

interface FieldErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  agreedToTerms?: string;
}

type Translate = ReturnType<typeof useTranslations<"auth">>;

function validate(t: Translate, fields: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  agreedToTerms: boolean;
}): FieldErrors {
  const errors: FieldErrors = {};

  if (!fields.fullName.trim()) errors.fullName = t("errors.nameRequired");

  if (!fields.email.trim()) {
    errors.email = t("errors.emailRequired");
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    errors.email = t("errors.emailInvalid");
  }

  if (!fields.password) {
    errors.password = t("errors.passwordRequired");
  } else if (fields.password.length < 8) {
    errors.password = t("errors.passwordTooShort");
  }

  if (!fields.confirmPassword) {
    errors.confirmPassword = t("errors.confirmRequired");
  } else if (fields.password !== fields.confirmPassword) {
    errors.confirmPassword = t("errors.passwordsMismatch");
  }

  if (!fields.agreedToTerms) {
    errors.agreedToTerms = t("errors.termsRequired");
  }

  return errors;
}

export default function SignUpPage() {
  const t = useTranslations("auth");
  const router = useRouter();
  const { mutate, isLoading, error } = useSignUp();
  const { isLoading: googleLoading, trigger: googleSignIn } = useGoogleSignIn();

  const [fields, setFields] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    referralCode: "",
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [codeCheck, setCodeCheck] = useState<SignupCodeCheck | null>(null);
  const [checkingCode, setCheckingCode] = useState(false);

  const changeCode = (value: string) => {
    setFields((f) => ({ ...f, referralCode: value }));
    setCodeCheck(null);
    setCheckingCode(value.trim().length >= 3);
  };

  // A promo that came in a link (?promo=CODE) fills the box, so they see it was picked up.
  useEffect(() => {
    const t = setTimeout(() => {
      const saved = savedPromo();
      if (saved) changeCode(saved);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // One box takes a referral code or a promo code; the API says which, and what it gives.
  useEffect(() => {
    const code = fields.referralCode.trim();
    if (code.length < 3) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      const res = await checkSignupCode(code);
      if (cancelled) return;
      setCheckingCode(false);
      setCodeCheck(res.data ?? null);
      // Kept now, so it is applied on the plans page even if they go on with Google.
      if (res.data?.type === "promo" && res.data.code) savePromo(res.data.code);
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [fields.referralCode]);

  const set = (key: keyof typeof fields) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFields((f) => ({ ...f, [key]: e.target.value }));
    setFieldErrors((fe) => ({ ...fe, [key]: undefined }));
  };

  const toggleAgreedToTerms = () => {
    setAgreedToTerms((v) => !v);
    setFieldErrors((fe) => ({ ...fe, agreedToTerms: undefined }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const errors = validate(t, { ...fields, agreedToTerms });
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    if (codeCheck && !codeCheck.valid) return;

    mutate(
      {
        fullName: fields.fullName,
        email: fields.email,
        password: fields.password,
        confirmPassword: fields.confirmPassword,
        referralCode: fields.referralCode || undefined,
      },
      (data) => {
        // Fired here, inside the success callback, so a failed sign-up never counts as a
        // conversion. trackSignUp cannot throw — see lib/analytics/meta.
        //
        // The user id is passed because the API sends this same event server-side, and the
        // two are deduplicated on an id built from it. Without the id the browser event is
        // skipped rather than double-counted; see trackSignUp.
        trackSignUp(data?.user?.id);
        if (data?.promo?.code) savePromo(data.promo.code);

        router.push(
          `/verify-email?email=${encodeURIComponent(fields.email)}&flow=signup`
        );
      }
    );
  };

  return (
    <AuthLayout heroImage="guitar">
      {/* Label */}
      <p className="font-heading text-[#C30100] uppercase text-xs tracking-[0.3em] mb-3">
        {t("signUp.eyebrow")}
      </p>

      {/* Heading */}
      <h1 className="font-heading text-white uppercase text-2xl sm:text-3xl leading-tight mb-8">
        {t("signUp.title")}
      </h1>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormError message={error} />
        {error?.includes("already have") && (
          <Link
            href={`/sign-in?email=${encodeURIComponent(fields.email)}`}
            className="font-body text-center text-sm font-semibold text-white underline underline-offset-4"
          >
            {t("signUp.signInWithEmail")}
          </Link>
        )}

        <AuthInput
          label={t("signUp.nameLabel")}
          type="text"
          placeholder={t("signUp.namePlaceholder")}
          value={fields.fullName}
          onChange={set("fullName")}
          error={fieldErrors.fullName}
          autoComplete="name"
        />

        <AuthInput
          label={t("emailLabel")}
          type="email"
          placeholder={t("emailPlaceholder")}
          value={fields.email}
          onChange={set("email")}
          error={fieldErrors.email}
          autoComplete="email"
        />

        <PasswordInput
          label={t("passwordLabel")}
          placeholder={t("passwordPlaceholder")}
          value={fields.password}
          onChange={set("password")}
          error={fieldErrors.password}
          autoComplete="new-password"
        />

        <PasswordInput
          label={t("confirmPasswordLabel")}
          placeholder={t("passwordPlaceholder")}
          value={fields.confirmPassword}
          onChange={set("confirmPassword")}
          error={fieldErrors.confirmPassword}
          autoComplete="new-password"
        />

        <div>
          <AuthInput
            label={t("signUp.codeLabel")}
            type="text"
            placeholder={t("signUp.codePlaceholder")}
            value={fields.referralCode}
            onChange={(e) => changeCode(e.target.value)}
            error={codeCheck && !codeCheck.valid ? codeCheck.message : undefined}
            autoCapitalize="characters"
          />
          {checkingCode && (
            <p className="font-body text-white/40 text-xs mt-1.5">{t("signUp.checkingCode")}</p>
          )}
          {codeCheck?.valid && (
            <p className="font-body text-green-400 text-xs mt-1.5 flex items-start gap-1.5">
              {codeCheck.type === "promo" && codeCheck.label && (
                <span className="shrink-0 rounded-full bg-green-500/20 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-green-300">
                  {codeCheck.label}
                </span>
              )}
              <span>{codeCheck.message}</span>
            </p>
          )}
        </div>

        {/* Distribution Agreement consent */}
        <div className="mt-1">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <div
              role="checkbox"
              aria-checked={agreedToTerms}
              tabIndex={0}
              onClick={toggleAgreedToTerms}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggleAgreedToTerms();
                }
              }}
              className={[
                "w-5 h-5 rounded border flex items-center justify-center shrink-0 mt-0.5 transition-colors",
                agreedToTerms
                  ? "border-[#C30100] bg-[#C30100]"
                  : fieldErrors.agreedToTerms
                    ? "border-red-500"
                    : "border-white/25 bg-[#1A0808] hover:border-white/40",
              ].join(" ")}
            >
              {agreedToTerms && <CheckIcon />}
            </div>
            <p className="font-body text-white/60 text-xs leading-relaxed">
              {t.rich("signUp.agreement", {
                agreement: (chunks) => (
                  <a
                    href="/agreements/songdis-distribution-agreement.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#C30100] hover:text-red-400 underline underline-offset-2 transition-colors"
                  >
                    {chunks}
                  </a>
                ),
                terms: (chunks) => (
                  <Link
                    href="/terms"
                    className="text-[#C30100] hover:text-red-400 underline underline-offset-2 transition-colors"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          </label>
          {fieldErrors.agreedToTerms && (
            <p className="font-body text-red-400 text-xs mt-2">
              {fieldErrors.agreedToTerms}
            </p>
          )}
        </div>

        <div className="mt-2">
          <AuthButton type="submit" isLoading={isLoading}>
            {t("signUp.submit")}
          </AuthButton>
        </div>

        <p className="font-body text-white/50 text-sm text-center">
          {t("signUp.haveAccount")}{" "}
          <Link
            href="/sign-in"
            className="text-[#C30100] hover:text-red-400 transition-colors inline-flex items-center min-h-[44px] px-2"
          >
            {t("signUp.signIn")}
          </Link>
        </p>

        <div className="flex items-center gap-3 my-1">
          <div className="flex-1 h-px bg-white/10" />
          <span className="font-body text-white/30 text-xs uppercase tracking-widest">
            {t("orContinueWith")}
          </span>
          <div className="flex-1 h-px bg-white/10" />
        </div>

        <AuthButton
          type="button"
          variant="outline"
          isLoading={googleLoading}
          onClick={googleSignIn}
        >
          <GoogleIcon />
          {t("continueWithGoogle")}
        </AuthButton>
      </form>
    </AuthLayout>
  );
}

function CheckIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}