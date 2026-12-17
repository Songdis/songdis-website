"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { setToken } from "@/lib/api/core";
import { AuthShell } from "../_components/AuthShell";
import { EpkCodeStep } from "../_components/EpkCodeStep";

/** Google sends getepk sign-ins back here (the backend's /auth/google/callback, state=getepk). */
function CallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const challenge = params.get("two_factor") === "email" ? params.get("challenge") : null;
  const failed = !challenge && (!params.get("token") || Boolean(params.get("error")));

  useEffect(() => {
    if (challenge) return;
    const token = params.get("token");
    if (!token || failed) {
      const t = setTimeout(() => router.replace("/sign-in"), 3000);
      return () => clearTimeout(t);
    }
    setToken(token);
    router.replace("/app");
  }, [params, router, failed, challenge]);

  if (challenge) {
    return (
      <AuthShell title="One more" accent="step.">
        <EpkCodeStep challenge={challenge} hint={params.get("hint")} onDone={() => router.replace("/app")} onRestart={() => router.replace("/sign-in")} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={failed ? "That didn't" : "Signing you"}
      accent={failed ? "work." : "in…"}
      subtitle={failed ? "Google sign-in was cancelled or failed. Taking you back to try again." : undefined}
    >
      {null}
    </AuthShell>
  );
}

export default function CallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackInner />
    </Suspense>
  );
}
