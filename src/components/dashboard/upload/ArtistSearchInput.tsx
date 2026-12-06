"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { searchSpotifyArtists, type SpotifyArtist } from "@/lib/api/auth";
import type { ArtistProfile } from "@/components/dashboard/settings/ArtistProfileModal";

const MIN_CHARS = 3;
const DEBOUNCE_MS = 450;
const SHOWN = 5;
const found = new Map<string, SpotifyArtist[]>();

function keyOf(q: string): string {
  return q.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
}

export default function ArtistSearchInput({
  profiles,
  value,
  spotifyId,
  placeholder,
  onChange,
}: {
  profiles: ArtistProfile[];
  value: string;
  spotifyId?: string;
  placeholder: string;
  onChange: (name: string, artistId?: string, spotifyId?: string) => void;
}) {
  const t = useTranslations("dashboard.upload.artistSearch");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [, setFetches] = useState(0);
  const [failedFor, setFailedFor] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const text = value ?? "";
  const q = keyOf(text);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const mine = useMemo(
    () => profiles.filter((p) => keyOf(p.stageName || p.fullName || "").includes(q)),
    [profiles, q],
  );
  const exactMine = mine.some((p) => keyOf(p.stageName || p.fullName || "") === q);
  const wantsSpotify = open && dirty && !spotifyId && !exactMine && q.length >= MIN_CHARS;
  const cached = found.get(q);

  useEffect(() => {
    if (!wantsSpotify || cached) return;
    let live = true;
    const timer = setTimeout(async () => {
      const res = await searchSpotifyArtists(q);
      if (!res.error) found.set(q, (res.data?.artists ?? []).slice(0, SHOWN));
      if (!live) return;
      if (res.error) setFailedFor(q);
      else setFetches((n) => n + 1);
    }, DEBOUNCE_MS);
    return () => { live = false; clearTimeout(timer); };
  }, [q, wantsSpotify, cached]);

  const unavailable = wantsSpotify && !cached && failedFor === q;
  const searching = wantsSpotify && !cached && !unavailable;
  const spotifyList = wantsSpotify ? cached ?? [] : [];
  const showMenu = open && (mine.length > 0 || wantsSpotify);
  const compact = useMemo(() => new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }), [locale]);

  const pick = (name: string, artistId?: string, spotify?: string) => {
    onChange(name, artistId, spotify);
    setDirty(false);
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <input
        type="text"
        value={text}
        onChange={(e) => { setDirty(true); onChange(e.target.value); }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        className={[
          "w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-2.5 font-body text-white text-xs placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors",
          spotifyId ? "pe-9" : "",
        ].join(" ")}
      />
      {spotifyId && (
        <span title={t("linked")} className="absolute end-3 top-1/2 -translate-y-1/2 text-[#1DB954]">
          <SpotifyMark />
        </span>
      )}
      {showMenu && (
        <div className="absolute z-50 top-full start-0 end-0 mt-1 bg-[#1A0808] border border-white/[0.07] rounded-lg shadow-xl max-h-72 overflow-y-auto py-1">
          {mine.length > 0 && (
            <>
              <p className="px-4 pt-1.5 pb-1 font-body text-[10px] uppercase tracking-wider text-white/30">{t("yourArtists")}</p>
              {mine.map((p) => {
                const name = p.stageName || p.fullName;
                return (
                  <button key={p.id} type="button" onMouseDown={(e) => { e.preventDefault(); pick(name, p.id); }}
                    className="w-full text-start px-4 py-2 font-body text-white text-xs hover:bg-white/[0.05] transition-colors">
                    {name}
                    {p.fullName && p.stageName ? <span className="text-white/30 ms-1">({p.fullName})</span> : null}
                  </button>
                );
              })}
            </>
          )}
          {wantsSpotify && (
            <>
              <p className="px-4 pt-2 pb-1 font-body text-[10px] uppercase tracking-wider text-white/30 flex items-center gap-1.5">
                <span className="text-[#1DB954]"><SpotifyMark /></span>{t("onSpotify")}
              </p>
              {searching && spotifyList.length === 0 && (
                <p className="px-4 py-2 font-body text-white/40 text-xs">{t("searching")}</p>
              )}
              {spotifyList.map((a) => (
                <button key={a.spotify_id} type="button" onMouseDown={(e) => { e.preventDefault(); pick(a.name, undefined, a.spotify_id); }}
                  className="w-full flex items-center gap-3 text-start px-4 py-2 hover:bg-white/[0.05] transition-colors">
                  {a.image_url
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={a.image_url} alt="" className="h-7 w-7 rounded-full object-cover shrink-0" loading="lazy" />
                    : <span className="h-7 w-7 rounded-full bg-white/10 shrink-0" />}
                  <span className="min-w-0">
                    <span className="block font-body text-white text-xs truncate">{a.name}</span>
                    <span className="block font-body text-white/35 text-[10px]">
                      {t("followers", { count: a.followers ?? 0, formatted: compact.format(a.followers ?? 0) })}
                    </span>
                  </span>
                </button>
              ))}
              {!searching && (spotifyList.length === 0 || unavailable) && (
                <p className="px-4 py-2 font-body text-white/40 text-xs">{unavailable ? t("unavailable") : t("notOnSpotify")}</p>
              )}
              {!searching && spotifyList.length > 0 && (
                <p className="px-4 pt-1 pb-1.5 font-body text-white/25 text-[10px]">{t("notListed")}</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function SpotifyMark() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.52 17.34c-.24.36-.66.48-1.02.24-2.82-1.74-6.36-2.1-10.56-1.14-.42.12-.78-.18-.9-.54-.12-.42.18-.78.54-.9 4.56-1.02 8.52-.6 11.64 1.32.42.18.48.66.3 1.02zm1.44-3.3c-.3.42-.84.6-1.26.3-3.24-1.98-8.16-2.58-11.94-1.38-.48.12-1.02-.12-1.14-.6-.12-.48.12-1.02.6-1.14C9.6 9.9 15 10.56 18.72 12.84c.36.18.54.78.24 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.3c-.6.18-1.2-.18-1.38-.72-.18-.6.18-1.2.72-1.38 4.26-1.26 11.28-1.02 15.72 1.62.54.3.72 1.02.42 1.56-.3.42-1.02.6-1.56.3z" />
    </svg>
  );
}
