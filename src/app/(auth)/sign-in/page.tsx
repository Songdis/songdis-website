"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import AuthLayout from "@/components/auth/AuthLayout";
import {
  AuthInput,
  PasswordInput,
  AuthButton,
  FormError,
} from "@/components/auth/AuthPrimitives";
import { useSignIn, useGoogleSignIn } from "@/lib/hooks/useAuth";
import { GoogleIcon } from "@/components/auth/GoogleIcon";
import LoginCodeStep from "@/components/auth/LoginCodeStep";
import { startCodeLogin, type AuthSuccessResponse } from "@/lib/api/auth";

function SignInInner() {
  const t = useTranslations("auth");
  const router = useRouter();
  const params = useSearchParams();

  const redirect = params.get("redirect");
  const destination =
    redirect && redirect.startsWith("/") && !redirect.startsWith("//")
      ? redirect
      : "/dashboard";
  const { mutate, isLoading, error } = useSignIn();
  const { isLoading: googleLoading, trigger: googleSignIn } = useGoogleSignIn();

  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [codeStep, setCodeStep] = useState<{
    challenge: string;
    hint?: string;
  } | null>(null);
  const [restartNote, setRestartNote] = useState(false);
  const [mode, setMode] = useState<"code" | "password">("code");
  const [sending, setSending] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (localStorage.getItem("songdis_signin_mode") === "password") setMode("password");
    } catch {}
  }, []);

  const switchMode = (next: "code" | "password") => {
    setMode(next);
    setFieldErrors({});
    setCodeError(null);
    setRestartNote(false);
    try {
      localStorage.setItem("songdis_signin_mode", next);
    } catch {}
  };

  const sendCode = async () => {
    if (!email.trim()) {
      setFieldErrors({ email: t("errors.emailRequired") });
      return;
    }
    setSending(true);
    setCodeError(null);
    setRestartNote(false);
    const res = await startCodeLogin(email.trim());
    setSending(false);
    if (res.error || !res.data?.challenge) {
      setCodeError(res.error ?? t("code.wrong"));
      return;
    }
    setCodeStep({ challenge: res.data.challenge, hint: res.data.email_hint });
  };
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "code") {
      sendCode();
      return;
    }

    const errors: typeof fieldErrors = {};
    if (!email.trim()) errors.email = t("errors.emailRequired");
    if (!password) errors.password = t("errors.passwordRequired");
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setRestartNote(false);
    mutate({ email, password }, (data) => {
      if (data?.two_factor === "email" && data.challenge) {
        setCodeStep({ challenge: data.challenge, hint: data.email_hint });
        return;
      }
      done(data);
    });
  };

  const done = (data: AuthSuccessResponse | null) => {
    // A partner has no artist dashboard to land on — every screen there calls endpoints
    // their token is deliberately blocked from, so `destination` would only produce a
    // wall of 403s. A deep link that is already inside the portal is still honoured.
    if (data?.user?.partner_id) {
      router.push(
        destination.startsWith("/partner") ? destination : "/partner",
      );
      return;
    }

    router.push(destination);
  };

  return (
    <AuthLayout heroImage="guitar">
      <p className="font-heading text-[#C30100] uppercase text-xs text-center  mb-3">
        {t("signIn.eyebrow")}
      </p>

      <h1 className="font-heading text-white text-center uppercase text-xl sm:text-2xl leading-[36px] mb-8">
        {t("signIn.title")}
      </h1>

      {codeStep ? (
        <LoginCodeStep
          challenge={codeStep.challenge}
          hint={codeStep.hint}
          onDone={done}
          onRestart={() => {
            setCodeStep(null);
            setPassword("");
            setRestartNote(true);
          }}
        />
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-4"
        >
          <FormError message={restartNote ? t("code.expired") : mode === "code" ? codeError : error} />

          <AuthInput
            label={t("emailLabel")}
            type="email"
            placeholder={t("emailPlaceholder")}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setFieldErrors((fe) => ({ ...fe, email: undefined }));
            }}
            error={fieldErrors.email}
            autoComplete="email"
          />
          {mode === "code" ? (
            <p className="font-body text-white/50 text-xs -mt-1">{t("signIn.codeNote")}</p>
          ) : (
          <div className="flex flex-col gap-1.5">
            <PasswordInput
              label={t("passwordLabel")}
              placeholder={t("passwordPlaceholder")}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setFieldErrors((fe) => ({ ...fe, password: undefined }));
              }}
              error={fieldErrors.password}
              autoComplete="current-password"
            />
            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="font-body text-[#C30100] text-xs hover:text-red-400 transition-colors inline-flex items-center min-h-[44px] px-2 -me-2"
              >
                {t("signIn.forgot")}
              </Link>
            </div>
          </div>
          )}

          <div className="mt-2 flex flex-col items-center gap-1">
            <AuthButton type="submit" isLoading={mode === "code" ? sending : isLoading}>
              {mode === "code" ? t("signIn.sendCode") : t("signIn.submit")}
            </AuthButton>
            <button
              type="button"
              onClick={() => switchMode(mode === "code" ? "password" : "code")}
              className="font-body text-white/60 text-sm hover:text-white transition-colors inline-flex items-center min-h-[44px] px-2"
            >
              {mode === "code" ? t("signIn.usePassword") : t("signIn.useCode")}
            </button>
          </div>

          <p className="font-body text-white/50 text-sm text-center">
            {t("signIn.firstTime")}{" "}
            <Link
              href="/sign-up"
              className="text-[#C30100] hover:text-red-400 transition-colors inline-flex items-center min-h-[44px] px-2"
            >
              {t("signIn.signUp")}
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
      )}
    </AuthLayout>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={null}>
      <SignInInner />
    </Suspense>
  );
}
