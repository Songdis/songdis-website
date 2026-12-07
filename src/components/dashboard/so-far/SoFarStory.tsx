"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { SoFarRecap } from "@/lib/api/soFar";
import { drawSoFarCard } from "./card";
import { countryName, flag, socialName, storeName } from "./labels";

const SLIDE_MS = 7000;

type Song = { title: string; cover: string; audio?: string | null };
type Slide = { key: string; tone: string; body: React.ReactNode; song?: Song };

function Cover(props: React.ImgHTMLAttributes<HTMLImageElement>) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt="" {...props} />;
}

const OWN_COVERS = new Set(["top-song", "releases", "social"]);

export default function SoFarStory({ recap, onClose }: { recap: SoFarRecap; onClose: () => void }) {
  const t = useTranslations("dashboard.soFar");
  const format = useFormatter();
  const locale = useLocale();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [cardState, setCardState] = useState<"idle" | "making" | "saved">("idle");
  const held = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playing = useRef<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);

  const n = (v: number) => format.number(v);
  const pct = (v: number) => format.number(v, { style: "percent", maximumFractionDigits: 0 });
  const name = recap.artist.name ?? "";
  const otherStores = t("otherStores");

  const range = useMemo(() => {
    const from = format.dateTime(new Date(`${recap.from}T00:00:00`), { day: "numeric", month: "short" });
    const through = recap.through
      ? format.dateTime(new Date(`${recap.through}T00:00:00`), { day: "numeric", month: "short", year: "numeric" })
      : String(recap.year);
    return t("range", { from, through });
  }, [format, recap.from, recap.through, recap.year, t]);

  const share = useCallback(async () => {
    setCardState("making");
    try {
      const blob = await drawSoFarCard(recap, {
        t: (key, values) => t(key, values),
        number: n,
        locale,
        range,
        otherStores,
      });
      const file = new File([blob], `songdis-so-far-${recap.year}.png`, { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: t("title") });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
      setCardState("saved");
    } catch {
      setCardState("idle");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recap, locale, range, otherStores, t]);

  const slides = useMemo<Slide[]>(() => {
    const list: Slide[] = [];
    const kicker = (text: string) => <p className="font-body text-white/60 text-xs uppercase tracking-[0.25em] mb-4">{text}</p>;

    list.push({
      key: "intro",
      tone: "from-[#C30100] via-[#5a0505] to-[#0E0808]",
      body: (
        <div className="flex flex-col items-center text-center gap-6">
          {kicker(t("intro.kicker", { year: recap.year }))}
          {recap.artist.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={recap.artist.image} alt="" className="w-32 h-32 rounded-full object-cover border-4 border-white/20" />
          )}
          <h2 className="font-heading text-white text-3xl leading-tight">{t("intro.title", { name })}</h2>
          <p className="font-body text-white/60 text-sm">{range}</p>
          <p className="font-body text-white/40 text-xs mt-6 animate-pulse">{t("intro.tap")}</p>
        </div>
      ),
    });

    if (recap.kind === "quiet") {
      list.push({
        key: "quiet",
        tone: "from-[#1a0a0a] via-[#2a0808] to-[#C30100]",
        body: (
          <div className="flex flex-col items-center text-center gap-5">
            <h2 className="font-heading text-white text-3xl">{t("quiet.title")}</h2>
            <p className="font-body text-white/70 text-base">{t("quiet.text")}</p>
            <Link href="/dashboard/music" className="mt-4 rounded-full bg-white text-[#0E0808] font-heading uppercase text-xs tracking-widest px-6 py-3">
              {t("quiet.cta")}
            </Link>
          </div>
        ),
      });
      return list;
    }

    const socialSlide = (): Slide | null => {
      const social = recap.social;
      if (social && (social.tiktok_views > 0 || social.ugc_views > 0)) {
        const outlets = social.ugc_platforms.filter((p) => p.views > 0 && social.ugc_views > 0 && Math.round((p.views / social.ugc_views) * 100) > 0);
        const top = social.tiktok_top;
        return {
          key: "social",
          tone: "from-[#0E0808] via-[#25080f] to-[#C30100]",
          body: (
            <div className="flex flex-col items-center text-center w-full">
              {kicker(t("social.kicker"))}
              {social.tiktok_views > 0 ? (
                <>
                  <p className="font-body text-white/80 text-xl">{t("social.tiktokTitle")}</p>
                  <p className="font-heading text-white text-5xl my-3 break-all">{n(social.tiktok_views)}</p>
                  <p className="font-body text-white/80 text-lg">{t("social.tiktokUnit")}</p>
                </>
              ) : (
                <>
                  <p className="font-body text-white/80 text-xl">{t("social.ugcTitle")}</p>
                  <p className="font-heading text-white text-5xl my-3 break-all">{n(social.ugc_views)}</p>
                  <p className="font-body text-white/80 text-lg">{t("social.ugcUnit")}</p>
                </>
              )}
              {top && (
                <div className="mt-6 flex items-center gap-3 rounded-2xl bg-white/10 p-3 w-full text-start">
                  {top.cover ? (
                    <Cover src={top.cover} className="w-14 h-14 rounded-lg object-cover shrink-0" />
                  ) : (
                    <span className="w-14 h-14 rounded-lg bg-white/10 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="font-body text-white/50 text-[11px] uppercase tracking-widest">{t("social.tiktokTop")}</p>
                    <p className="font-heading text-white text-base truncate">{top.title}</p>
                    <p className="font-body text-white/60 text-xs">{t("social.views", { count: n(top.views) })}</p>
                  </div>
                </div>
              )}
              {social.tiktok_views > 0 && social.ugc_views > 0 && (
                <p className="font-body text-white/70 text-sm mt-6">{t("social.ugcLine", { count: n(social.ugc_views) })}</p>
              )}
              {outlets.length > 1 && (
                <div className="mt-4 w-full space-y-3">
                  {outlets.map((p) => (
                    <div key={p.key}>
                      <div className="flex justify-between font-body text-white text-sm mb-1">
                        <span>{socialName(p.key, otherStores)}</span>
                        <span className="text-white/60">{pct(p.views / social.ugc_views)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full rounded-full bg-white" style={{ width: `${Math.max(2, (p.views / social.ugc_views) * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {social.through && (
                <p className="font-body text-white/40 text-[11px] mt-6">
                  {t("social.through", { month: format.dateTime(new Date(`${social.through}-01T00:00:00`), { month: "long" }) })}
                </p>
              )}
            </div>
          ),
        };
      }
      return null;
    };

    if (recap.kind === "streams") {
      list.push({
        key: "streams",
        tone: "from-[#0E0808] via-[#3a0606] to-[#C30100]",
        body: (
          <div className="flex flex-col items-center text-center">
            {kicker(t("streams.kicker"))}
            <p className="font-body text-white/80 text-xl">{t("streams.title")}</p>
            <p className="font-heading text-white text-6xl my-4 break-all">{n(recap.streams)}</p>
            <p className="font-body text-white/80 text-xl">{t("streams.unit")}</p>
            {recap.countries_count > 0 && (
              <p className="font-body text-white/60 text-sm mt-6">{t("streams.countries", { count: recap.countries_count })}</p>
            )}
          </div>
        ),
      });

      if (recap.top_tracks.length > 0) {
        const [top, ...rest] = recap.top_tracks;
        list.push({
          key: "top-song",
          tone: "from-[#C30100] via-[#7a0303] to-[#140808]",
          body: (
            <div className="flex flex-col items-center text-center w-full">
              {kicker(t("topSong.kicker"))}
              {top.cover && (
                <Cover src={top.cover} className="w-44 h-44 rounded-2xl object-cover shadow-2xl shadow-black/50 mb-6" />
              )}
              <h2 className="font-heading text-white text-4xl leading-tight break-words">{top.title}</h2>
              <p className="font-body text-white/70 text-sm mt-3">{t("topSong.streams", { count: n(top.streams) })}</p>
              {rest.length > 0 && (
                <div className="mt-10 w-full text-start">
                  <p className="font-body text-white/50 text-xs uppercase tracking-widest mb-3">{t("topSong.alsoLoved")}</p>
                  <ol className="space-y-2">
                    {rest.slice(0, 4).map((tr, i) => (
                      <li key={tr.title + i} className="flex items-center justify-between gap-3 font-body text-white text-sm">
                        <span className="flex items-center gap-3 min-w-0">
                          <span className="text-white/40 w-3 shrink-0">{i + 2}</span>
                          {tr.cover ? (
                            <Cover src={tr.cover} className="w-9 h-9 rounded-md object-cover shrink-0" />
                          ) : (
                            <span className="w-9 h-9 rounded-md bg-white/10 shrink-0" />
                          )}
                          <span className="truncate">{tr.title}</span>
                        </span>
                        <span className="text-white/50 shrink-0">{n(tr.streams)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          ),
        });
      }

      const stores = recap.platforms.filter((p) => p.streams > 0 && Math.round(p.share * 100) > 0);
      if (stores.length > 0) {
        const top = stores[0];
        list.push({
          key: "stores",
          tone: "from-[#140808] via-[#2b0b0b] to-[#8a0202]",
          body: (
            <div className="flex flex-col items-center text-center w-full">
              {kicker(t("stores.kicker"))}
              <h2 className="font-heading text-white text-3xl leading-tight">{t("stores.title", { store: storeName(top.key, otherStores) })}</h2>
              <p className="font-body text-white/70 text-sm mt-3">{t("stores.share", { percent: pct(top.share) })}</p>
              <div className="mt-10 w-full space-y-3">
                {stores.map((p) => (
                  <div key={p.key}>
                    <div className="flex justify-between font-body text-white text-sm mb-1">
                      <span>{storeName(p.key, otherStores)}</span>
                      <span className="text-white/60">{pct(p.share)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-white" style={{ width: `${Math.max(2, p.share * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ),
        });
      }

      const socialFirst = socialSlide();
      if (socialFirst) list.push(socialFirst);

      if (recap.top_countries.length > 0) {
        const top = recap.top_countries[0];
        list.push({
          key: "countries",
          tone: "from-[#8a0202] via-[#3a0606] to-[#0E0808]",
          body: (
            <div className="flex flex-col items-center text-center w-full">
              {kicker(t("countries.kicker"))}
              <p className="text-7xl mb-4" aria-hidden>{flag(top.code)}</p>
              <h2 className="font-heading text-white text-3xl leading-tight">{t("countries.title", { country: countryName(top.code, locale) })}</h2>
              {recap.top_countries.length > 1 && (
                <div className="mt-10 w-full text-start">
                  <p className="font-body text-white/50 text-xs uppercase tracking-widest mb-3">{t("countries.list")}</p>
                  <ol className="space-y-2">
                    {recap.top_countries.map((c, i) => (
                      <li key={c.code} className="flex items-center justify-between gap-3 font-body text-white text-sm">
                        <span className="truncate"><span className="text-white/40 me-2">{i + 1}</span>{flag(c.code)} {countryName(c.code, locale)}</span>
                        <span className="text-white/50 shrink-0">{n(c.streams)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          ),
        });
      }

      if (recap.best_month) {
        const month = format.dateTime(new Date(`${recap.best_month.month}-01T00:00:00`), { month: "long" });
        list.push({
          key: "best-month",
          tone: "from-[#0E0808] via-[#5a0505] to-[#C30100]",
          body: (
            <div className="flex flex-col items-center text-center">
              {kicker(t("bestMonth.kicker"))}
              <h2 className="font-heading text-white text-4xl leading-tight">{t("bestMonth.title", { month })}</h2>
              <p className="font-body text-white/70 text-base mt-4">{t("bestMonth.streams", { count: n(recap.best_month.streams) })}</p>
            </div>
          ),
        });
      }

      const { age, gender } = recap.listeners;
      if (age || gender) {
        const genderKey = gender?.key === "male" ? "male" : gender?.key === "female" ? "female" : "other";
        list.push({
          key: "listeners",
          tone: "from-[#C30100] via-[#3a0606] to-[#140808]",
          body: (
            <div className="flex flex-col items-center text-center gap-6">
              {kicker(t("listeners.kicker"))}
              {age && <h2 className="font-heading text-white text-3xl leading-tight">{t("listeners.age", { age: age.key.replace("_plus", "+").replace("_", "–") })}</h2>}
              {gender && <p className="font-body text-white/80 text-lg">{t(`listeners.${genderKey}`, { percent: pct(gender.share) })}</p>}
            </div>
          ),
        });
      }
    }

    if (recap.kind !== "streams") {
      const socialOnly = socialSlide();
      if (socialOnly) list.push(socialOnly);
    }

    if (recap.releases.count > 0) {
      list.push({
        key: "releases",
        tone: "from-[#140808] via-[#5a0505] to-[#C30100]",
        body: (
          <div className="flex flex-col items-center text-center w-full">
            {kicker(t("releases.kicker"))}
            <h2 className="font-heading text-white text-3xl leading-tight">{t("releases.title", { count: recap.releases.count })}</h2>
            {recap.releases.items?.length ? (
              <ul className="mt-8 grid grid-cols-3 gap-3 w-full">
                {recap.releases.items.map((r, i) => (
                  <li key={r.title + i} className="min-w-0">
                    {r.cover ? (
                      <Cover src={r.cover} className="w-full aspect-square rounded-xl object-cover shadow-lg shadow-black/40" />
                    ) : (
                      <span className="block w-full aspect-square rounded-xl bg-white/10" />
                    )}
                    <p className="font-body text-white/80 text-xs mt-2 truncate">{r.title}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="mt-8 space-y-2 w-full">
                {recap.releases.titles.map((title, i) => (
                  <li key={title + i} className="font-body text-white/80 text-base truncate">{title}</li>
                ))}
              </ul>
            )}
          </div>
        ),
      });
    }

    if (recap.kind === "first_steps") {
      list.push({
        key: "first-steps",
        tone: "from-[#0E0808] via-[#3a0606] to-[#8a0202]",
        body: (
          <div className="flex flex-col items-center text-center gap-5">
            {kicker(t("firstSteps.kicker"))}
            <h2 className="font-heading text-white text-3xl">{t("firstSteps.title")}</h2>
            <p className="font-body text-white/70 text-base">{t("firstSteps.text")}</p>
          </div>
        ),
      });
    }

    if (recap.rank_percent) {
      list.push({
        key: "rank",
        tone: "from-[#C30100] via-[#8a0202] to-[#0E0808]",
        body: (
          <div className="flex flex-col items-center text-center">
            {kicker(t("rank.kicker"))}
            <h2 className="font-heading text-white text-5xl leading-tight">{t("rank.title", { percent: recap.rank_percent })}</h2>
            <p className="font-body text-white/70 text-base mt-4">{t("rank.text")}</p>
          </div>
        ),
      });
    }

    list.push({
      key: "closing",
      tone: "from-[#0E0808] via-[#2a0808] to-[#C30100]",
      body: (
        <div className="flex flex-col items-center text-center gap-6 w-full">
          {kicker(t("closing.kicker"))}
          <p className="font-body text-white text-2xl leading-snug">{recap.ayo_line || t("closing.fallback")}</p>
          <div className="flex flex-col gap-3 w-full mt-6" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
            {recap.kind === "streams" && (
              <button onClick={share} disabled={cardState === "making"}
                className="rounded-full bg-white text-[#0E0808] font-heading uppercase text-xs tracking-widest py-3.5 disabled:opacity-60">
                {cardState === "making" ? t("closing.making") : cardState === "saved" ? t("closing.saved") : t("closing.share")}
              </button>
            )}
            <button onClick={() => { setIndex(0); setElapsed(0); }}
              className="rounded-full border border-white/40 text-white font-heading uppercase text-xs tracking-widest py-3.5">
              {t("closing.again")}
            </button>
            <button onClick={onClose} className="font-body text-white/60 text-sm py-2">{t("closing.done")}</button>
          </div>
        </div>
      ),
    });

    const songs = recap.songs ?? [];
    let k = 0;
    return list.map((slide) => {
      if (songs.length === 0 || OWN_COVERS.has(slide.key)) return slide;
      return { ...slide, song: songs[k++ % songs.length] };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recap, t, locale, range, otherStores, cardState, share, onClose]);

  const last = slides.length - 1;
  const go = useCallback((to: number) => {
    setIndex(Math.max(0, Math.min(last, to)));
    setElapsed(0);
  }, [last]);

  useEffect(() => {
    if (paused || index === last) return;
    const started = Date.now() - elapsed;
    const timer = setInterval(() => {
      const e = Date.now() - started;
      if (e >= SLIDE_MS) {
        clearInterval(timer);
        go(index + 1);
      } else {
        setElapsed(e);
      }
    }, 100);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, paused, last, go]);

  useEffect(() => {
    const rtl = document.documentElement.dir === "rtl";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(index + (rtl ? -1 : 1));
      if (e.key === "ArrowLeft") go(index + (rtl ? 1 : -1));
      if (e.key === " ") { e.preventDefault(); setPaused((p) => !p); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, go, onClose]);

  const onTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (held.current) { held.current = false; return; }
    unlock();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const rtl = document.documentElement.dir === "rtl";
    const back = rtl ? x > 0.67 : x < 0.33;
    go(index + (back ? -1 : 1));
  };

  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDown = () => {
    holdTimer.current = setTimeout(() => { held.current = true; setPaused(true); }, 250);
  };
  const onUp = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    if (held.current) setPaused(false);
  };

  const playlist = useMemo<Song[]>(() => {
    const options = [recap.top_tracks[0], recap.social?.tiktok_top, ...(recap.songs ?? []), ...(recap.releases.items ?? [])];
    const seen = new Set<string>();
    const list: Song[] = [];
    for (const o of options) {
      if (!o?.audio || seen.has(o.audio)) continue;
      seen.add(o.audio);
      list.push({ title: o.title, cover: o.cover ?? "", audio: o.audio });
    }
    return list;
  }, [recap]);
  const perSong = Math.max(3, Math.ceil(slides.length / Math.max(1, playlist.length)));
  const current = playlist.length ? playlist[Math.floor(index / perSong) % playlist.length] : null;
  const wanted = current?.audio ?? null;
  const pillSong = slides[index] && !OWN_COVERS.has(slides[index].key) ? (current ?? slides[index].song ?? null) : null;
  const pillCover = current?.cover || slides[index]?.song?.cover || "";

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (!wanted) {
      el.pause();
      playing.current = null;
      return;
    }
    if (playing.current === wanted) return;
    const switching = playing.current !== null && !el.paused;
    playing.current = wanted;
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const start = () => {
      if (cancelled) return;
      el.src = wanted;
      el.volume = 0;
      el.addEventListener("loadedmetadata", () => {
        const d = el.duration;
        if (Number.isFinite(d) && d > 40) el.currentTime = Math.min(60, Math.max(20, d * 0.3));
      }, { once: true });
      el.play().then(() => {
        setNeedsTap(false);
        let v = 0;
        timer = setInterval(() => {
          v = Math.min(0.8, v + 0.08);
          el.volume = v;
          if (v >= 0.8 && timer) clearInterval(timer);
        }, 60);
      }).catch(() => setNeedsTap(true));
    };

    if (switching) {
      let v = el.volume;
      timer = setInterval(() => {
        v = Math.max(0, v - 0.1);
        el.volume = v;
        if (v <= 0) {
          if (timer) clearInterval(timer);
          start();
        }
      }, 50);
    } else {
      start();
    }

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [wanted]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !playing.current) return;
    if (paused) el.pause();
    else el.play().catch(() => setNeedsTap(true));
  }, [paused]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
  }, [muted]);

  useEffect(() => {
    const el = audioRef.current;
    return () => { el?.pause(); };
  }, []);

  const unlock = () => {
    const el = audioRef.current;
    if (!el || !needsTap || !el.src) return;
    el.volume = 0.8;
    el.play().then(() => setNeedsTap(false)).catch(() => {});
  };

  const slide = slides[index];

  return (
    <div className="fixed inset-0 z-[120] bg-black flex items-center justify-center" role="dialog" aria-modal="true" aria-label={t("title")}>
      <div className={`relative w-full h-full sm:h-[min(92vh,860px)] sm:w-auto sm:aspect-[9/16] sm:rounded-3xl overflow-hidden bg-gradient-to-b ${slide.tone} transition-colors duration-700`}>
        <div className="absolute top-0 inset-x-0 z-20 p-3 flex gap-1">
          {slides.map((s, i) => (
            <div key={s.key} className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden">
              <div className="h-full bg-white" style={{ width: i < index ? "100%" : i === index ? `${index === last ? 100 : (elapsed / SLIDE_MS) * 100}%` : "0%" }} />
            </div>
          ))}
        </div>
        <div className="absolute top-6 inset-x-0 z-20 px-4 flex items-center justify-between">
          <p className="font-heading text-white/80 text-[11px] uppercase tracking-widest">{t("title")}</p>
          <div className="flex items-center gap-1">
            <button onClick={() => setPaused((p) => !p)} aria-label={paused ? t("play") : t("pause")} className="p-2 text-white/80 hover:text-white">
              {paused
                ? <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                : <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>}
            </button>
            {wanted && (
              <button onClick={() => { setMuted((m) => !m); unlock(); }} aria-label={muted ? t("soundOn") : t("soundOff")} className="p-2 text-white/80 hover:text-white">
                {muted
                  ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></svg>
                  : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M19 5a10 10 0 0 1 0 14" /></svg>}
              </button>
            )}
            <button onClick={onClose} aria-label={t("close")} className="p-2 text-white/80 hover:text-white">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>
        </div>

        {pillSong && pillCover && (
          <div key={`bg-${pillCover}`} aria-hidden className="absolute inset-0 pointer-events-none animate-fade-in">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pillCover} alt="" className="absolute inset-0 w-full h-full object-cover scale-125 blur-3xl opacity-30" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/50" />
          </div>
        )}

        <div
          className={`absolute inset-0 flex items-center justify-center px-8 pt-20 ${pillSong ? "pb-36" : "pb-24"} select-none cursor-pointer`}
          onClick={index === last ? undefined : onTap}
          onPointerDown={onDown}
          onPointerUp={onUp}
          onPointerLeave={onUp}
        >
          <div key={slide.key} className="w-full max-w-sm animate-fade-in">{slide.body}</div>
        </div>

        {pillSong && (
          <div key={`song-${slide.key}`} className="absolute bottom-20 inset-x-0 z-20 px-6 flex justify-center pointer-events-none animate-fade-in">
            <div className="flex items-center gap-3 rounded-full bg-black/35 backdrop-blur-md border border-white/10 ps-1.5 pe-4 py-1.5 max-w-full">
              {pillCover
                ? <Cover src={pillCover} className="w-9 h-9 rounded-full object-cover shrink-0 animate-[spin_8s_linear_infinite]" />
                : <span className="w-9 h-9 rounded-full bg-white/15 shrink-0" />}
              <span className="font-body text-white text-sm truncate">{pillSong.title}</span>
              <span aria-hidden className="flex items-end gap-0.5 h-3 shrink-0">
                <span className="w-0.5 h-full bg-white/80 animate-pulse" />
                <span className="w-0.5 h-2/3 bg-white/80 animate-pulse [animation-delay:150ms]" />
                <span className="w-0.5 h-1/3 bg-white/80 animate-pulse [animation-delay:300ms]" />
              </span>
            </div>
          </div>
        )}

        <div className="absolute bottom-0 inset-x-0 z-20 pb-5 flex flex-col items-center gap-1 pointer-events-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo.svg" alt="SongDis" className="h-7 w-auto" />
          <p className="font-body text-white/50 text-[10px] tracking-widest">songdis.com</p>
        </div>

        <audio ref={audioRef} preload="none" loop playsInline className="hidden" />
        {needsTap && wanted && !muted && (
          <div className="absolute top-16 inset-x-0 z-20 flex justify-center pointer-events-none">
            <p className="rounded-full bg-black/40 backdrop-blur px-3 py-1 font-body text-white/80 text-[11px]">{t("tapForSound")}</p>
          </div>
        )}
        <div className="sr-only" aria-live="polite">{`${index + 1} / ${slides.length}`}</div>
        <button onClick={() => go(index - 1)} aria-label={t("previous")} className="sr-only focus:not-sr-only focus:absolute focus:bottom-2 focus:start-2 text-white">{t("previous")}</button>
        <button onClick={() => go(index + 1)} aria-label={t("next")} className="sr-only focus:not-sr-only focus:absolute focus:bottom-2 focus:end-2 text-white">{t("next")}</button>
      </div>
    </div>
  );
}
