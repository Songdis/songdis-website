"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "@/lib/api/auth";
import { AuthShell, Field, FormError, GoogleButton, SubmitButton } from "../_components/AuthShell";
import { EpkCodeStep } from "../_components/EpkCodeStep";

export default function EpkSignIn() {
  return (
    <Suspense fallback={null}>
      <SignInInner />
    </Suspense>
  );
}

function SignInInner() {
  const router = useRouter();
  const [email, setEmail] = useState(useSearchParams().get("email") ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState<{ challenge: string; hint?: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await signIn({ email: email.trim(), password });
    if (res.data?.two_factor === "email" && res.data.challenge) {
      setCode({ challenge: res.data.challenge, hint: res.data.email_hint });
      setBusy(false);
      return;
    }
    if (res.error || !res.data?.token) {
      setError(res.error === "Invalid credentials" ? "That email and password don't match." : res.error);
      setBusy(false);
      return;
    }
    router.push("/app");
  };

  return (
    <AuthShell
      title="Welcome"
      accent="back."
      subtitle="SongDis artists: same email, same password."
      footer={
        <div className="flex flex-wrap justify-between gap-3">
          <span>
            New here?{" "}
            <Link href="/sign-up" className="font-bold text-[#101010] underline underline-offset-4">
              Make your EPK
            </Link>
          </span>
          <a href="https://songdis.com/forgot-password" className="underline underline-offset-4">
            Forgot password?
          </a>
        </div>
      }
    >
      {code ? (
        <EpkCodeStep
          challenge={code.challenge}
          hint={code.hint}
          onDone={() => router.push("/app")}
          onRestart={() => { setCode(null); setPassword(""); setError("That code expired. Sign in again."); }}
        />
      ) : (
      <>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />
        <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <Field
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
        <SubmitButton busy={busy}>Sign in</SubmitButton>
      </form>
      <GoogleButton />
      </>
      )}
    </AuthShell>
  );
}
