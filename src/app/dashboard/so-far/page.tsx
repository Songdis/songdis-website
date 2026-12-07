"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import SoFarStory from "@/components/dashboard/so-far/SoFarStory";
import { getSoFar, getSoFarProfiles, type SoFarProfile, type SoFarRecap } from "@/lib/api/soFar";

function SoFarScreen() {
  const t = useTranslations("dashboard.soFar");
  const router = useRouter();
  const params = useSearchParams();
  const [profiles, setProfiles] = useState<SoFarProfile[] | null>(null);
  const [recap, setRecap] = useState<SoFarRecap | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadingId, setLoadingId] = useState<number | null>(null);

  const open = useCallback(async (id: number) => {
    setLoadingId(id);
    setFailed(false);
    const res = await getSoFar(id);
    setLoadingId(null);
    if (res.data) setRecap(res.data);
    else setFailed(true);
  }, []);

  const load = useCallback(async () => {
    setFailed(false);
    const res = await getSoFarProfiles();
    if (!res.data) { setFailed(true); return; }
    const list = res.data.profiles;
    setProfiles(list);
    const wanted = Number(params.get("artist"));
    const pick = list.find((p) => p.id === wanted) ?? (list.length === 1 ? list[0] : null);
    if (pick) open(pick.id);
  }, [params, open]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const close = () => (profiles && profiles.length > 1 ? setRecap(null) : router.push("/dashboard"));

  if (recap) return <SoFarStory recap={recap} onClose={close} />;

  return (
    <div className="fixed inset-0 z-[120] bg-gradient-to-b from-[#C30100] via-[#3a0606] to-[#0E0808] flex items-center justify-center p-6">
      <button onClick={() => router.push("/dashboard")} aria-label={t("close")} className="absolute top-4 end-4 p-2 text-white/80 hover:text-white">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
      </button>
      <div className="w-full max-w-md text-center">
        <h1 className="font-heading text-white text-3xl mb-8">{t("title")}</h1>
        {failed ? (
          <div className="space-y-4">
            <p className="font-body text-white/80">{t("error")}</p>
            <button onClick={load} className="rounded-full bg-white text-[#0E0808] font-heading uppercase text-xs tracking-widest px-6 py-3">{t("retry")}</button>
          </div>
        ) : !profiles || profiles.length === 1 ? (
          <p className="font-body text-white/80 animate-pulse">{t("loading")}</p>
        ) : profiles.length === 0 ? (
          <div className="space-y-4">
            <p className="font-heading text-white text-xl">{t("quiet.title")}</p>
            <p className="font-body text-white/70">{t("quiet.text")}</p>
          </div>
        ) : (
          <>
            <p className="font-body text-white/70 text-sm mb-4">{t("chooseArtist")}</p>
            <div className="grid grid-cols-2 gap-3">
              {profiles.map((p) => (
                <button key={p.id} onClick={() => open(p.id)} disabled={loadingId !== null}
                  className="rounded-2xl bg-white/10 hover:bg-white/20 p-4 flex flex-col items-center gap-3 transition-colors disabled:opacity-60">
                  {p.image
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={p.image} alt="" className="w-16 h-16 rounded-full object-cover" />
                    : <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center font-heading text-white text-xl">{(p.name ?? "?").slice(0, 1)}</div>}
                  <span className="font-body text-white text-sm truncate max-w-full">{loadingId === p.id ? t("loading") : p.name}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function SoFarPage() {
  return (
    <Suspense>
      <SoFarScreen />
    </Suspense>
  );
}
