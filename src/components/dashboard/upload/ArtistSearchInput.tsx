"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { searchSpotifyArtists, type SpotifyArtist } from "@/lib/api/auth";
import type { ArtistProfile } from "@/components/dashboard/settings/ArtistProfileModal";

const MIN_CHARS = 3;
const DEBOUNCE_MS = 450;
const SHOWN = 5;
const found = new Map<string, SpotifyArtist[]>();

function spotifyIdFrom(link: string): string | undefined {
  return link.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?artist\/([A-Za-z0-9]{22})/)?.[1];
}

function keyOf(q: string): string {
  return q.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
}

export default function ArtistSearchInput({
  profiles,
  value,
  spotifyId,
  placeholder,
  onChange,
  link,
  onLink,
}: {
  profiles: ArtistProfile[];
  value: string;
  spotifyId?: string;
  placeholder: string;
  onChange: (name: string, artistId?: string, spotifyId?: string) => void;
  link?: string;
  onLink?: (link: string, spotifyId?: string) => void;
}) {
  const t = useTranslations("dashboard.upload.artistSearch");
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [, setFetches] = useState(0);
  const [failedFor, setFailedFor] = useState("");
  const [addingLink, setAddingLink] = useState(false);
  const linkText = link ?? "";
  const showLink = !!onLink && (addingLink || linkText !== "");
  const badLink = linkText.trim() !== "" && !/^https?:\/\/\S+\.\S+/i.test(linkText.trim());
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
        className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-2.5 font-body text-white text-xs placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors"
      />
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
              {mine.length > 0 && <div className="my-1 border-t border-white/[0.06]" />}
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
                  <span className="min-w-0 font-body text-white text-xs truncate">{a.name}</span>
                </button>
              ))}
              {!searching && (spotifyList.length === 0 || unavailable) && (
                <p className="px-4 py-2 font-body text-white/40 text-xs">{unavailable ? t("unavailable") : t("notOnSpotify")}</p>
              )}
              {!searching && spotifyList.length > 0 && (
                <p className="px-4 pt-1 pb-1.5 font-body text-white/25 text-[10px]">{t("notListed")}</p>
              )}
              {!searching && onLink && !showLink && (
                <button type="button" onMouseDown={(e) => { e.preventDefault(); setAddingLink(true); setOpen(false); }}
                  className="w-full text-start px-4 py-2 font-body text-[#FF6B6B] text-xs hover:bg-white/[0.05] transition-colors">
                  {t("addLink")}
                </button>
              )}
            </>
          )}
        </div>
      )}
      {showLink && (
        <div className="mt-1.5">
          <input
            type="url"
            inputMode="url"
            value={linkText}
            autoFocus={addingLink && linkText === ""}
            onChange={(e) => onLink?.(e.target.value, spotifyIdFrom(e.target.value))}
            placeholder={t("linkPlaceholder")}
            className={`w-full bg-[#0E0808] border rounded-lg px-4 py-2 font-body text-white text-xs placeholder:text-white/25 outline-none transition-colors ${badLink ? "border-[#C30100]" : "border-white/10 focus:border-[#C30100]"}`}
          />
          {badLink && <p className="mt-1 font-body text-[#FF6B6B] text-[10px]">{t("badLink")}</p>}
        </div>
      )}
    </div>
  );
}

