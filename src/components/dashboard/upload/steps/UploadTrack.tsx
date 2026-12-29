"use client";

import { useTranslations } from "next-intl";

import { useRef, useState, useEffect, useCallback } from "react";
import type { UploadState, Contributor, AdditionalArtist, StepFieldErrors } from "../UploadModal";
import { StepHeader, StepProgress, StepActions } from "../UploadModal";
import { uploadAudio } from "@/lib/api/music";
import { getProfile } from "@/lib/api/auth";
import type { UploadProgress } from "@/lib/api/music";
import type { ArtistProfile } from "@/components/dashboard/settings/ArtistProfileModal";
import ArtistSearchInput from "../ArtistSearchInput";
import TitleArtistHint, { useTitleRule } from "../TitleArtistHint";
import { stripArtistFromTitle } from "@/lib/upload/titleArtist";
import LyricsFix from "../LyricsFix";
import { RECORDING_COUNTRY_OPTIONS, countryCodeFromOption, optionFromCountryCode } from "../countries";

/** Recorded year: next year back to 1950, so older catalogue can be dated correctly. */
const YEARS = Array.from({ length: new Date().getFullYear() + 1 - 1950 + 1 }, (_, i) => String(new Date().getFullYear() + 1 - i));

/* --- Genre / Sub-genre data (matches old app) --------------- */

const GENRE_DATA: Record<string, string[]> = {
  Afrobeats: ["Afropop", "Afro-fusion", "Alté (Alternative)", "Afro-swing / Afro-bashment", "Afro-house", "Amapiano-infused Afrobeats"],
  "Hip Hop/Rap": ["Alternative Rap", "East Coast Rap", "West Coast Rap", "Gangsta Rap", "Trap", "Drill"],
  Pop: ["Dance Pop", "Electropop", "Teen Pop", "K-Pop", "J-Pop", "Indie Pop"],
  "R&B/Soul": ["Contemporary R&B", "Neo-Soul", "Soul", "Funk"],
  Rock: ["Alternative Rock", "Hard Rock", "Indie Rock", "Pop Rock"],
  Electronic: ["House", "Techno", "Trance", "Dubstep", "EDM"],
  Jazz: ["Smooth Jazz", "Contemporary Jazz", "Fusion"],
  Classical: ["Orchestral", "Chamber Music", "Opera"],
  Country: ["Contemporary Country", "Country Pop"],
  Reggae: ["Dancehall", "Roots Reggae", "Dub"],
  World: ["Afro-Beat", "Latin", "Reggaeton", "Highlife", "Fuji"],
  Gospel: ["Contemporary Gospel", "Traditional Gospel", "Gospel Rap"],
};

const GENRE_OPTIONS = Object.keys(GENRE_DATA);

/* --- Role constants ----------------------------------------- */

const WRITER_ROLES = ["Adapter", "Arranger", "Composer", "Librettist", "Lyricist", "Songwriter", "Transcriber", "Vocal Adaptation"];

const PRODUCTION_ROLES = ["Assistant Engineer", "Co-Producer", "Graphic Design", "Guitar Technician", "Mastering Engineer", "Mixing Engineer", "Producer", "Production Assistant", "Recording Engineer", "Sound Engineer", "Vocal Engineer"];

const PERFORMER_ROLES = [
  "12-String Guitar", "Accordion", "Acoustic Guitar", "Actor", "Alto Saxophone", "Alto Solo",
  "Background Vocals", "Banjo", "Baritone Saxophone", "Baritone Solo", "Bass Clarinet",
  "Bass Guitar", "Bass Trombone", "Bassoon", "Bells", "Bongos", "Cajon", "Cello", "Choir",
  "Choir Master", "Chorus", "Clarinet", "Classical Guitar", "Clavier", "Conductor", "Congas",
  "Cornet", "Countertenor Solo", "DJ", "Djembe", "Double Bass", "Drums", "Electric Guitar",
  "Ensemble", "Fiddle", "First Violin", "Flugelhorn", "Flute", "Guitar", "Hammond Organ",
  "Harmonica", "Harmony Vocals", "Harp", "Harpsichord", "Horn", "Keyboards", "Kora",
  "Lead Guitar", "Lead Vocals", "Lute", "Mandolin", "Metallophone", "Mezzo-Soprano Solo",
  "Mixed Artist", "Music Director", "Oboe", "Orchestra", "Organ", "Pedal Steel Guitar",
  "Percussion", "Piano", "Piccolo", "Programming", "Rap", "Recorder", "Rhodes Piano",
  "Rhythm Guitar", "Sampled Artist", "Saxophone", "Second Violin", "Sitar",
  "Soprano Saxophone", "Soprano Solo", "Steel Guitar", "Synthesizer", "Tabla", "Tambourine",
  "Tenor Saxophone", "Tenor Solo", "Timbales", "Timpani", "Trombone", "Trumpet", "Tuba",
  "Ukulele", "Upright Bass", "Viola", "Viola de Gamba", "Violin", "Vocal Ensemble",
  "Vocal Solo", "Vocals", "Whistle", "Xylophone",
];

/* --- Helpers ------------------------------------------------ */

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="font-body text-white/70 text-xs">{label}</label>
      {children}
      {hint && <p className="font-body text-white/30 text-[11px] leading-relaxed">{hint}</p>}
    </div>
  );
}

/**
 * Stereo AI Use. Shown as None / Partial / Full; stored as None / Some / All. Releases are
 * checked for AI-made audio, and one that says None while the audio is AI is held, so
 * this answer matters.
 */
const AI_USE_LABEL: Record<string, string> = { None: "None", Some: "Partial", All: "Full" };
const AI_USE_VALUE: Record<string, string> = { None: "None", Partial: "Some", Full: "All" };

function DashSelect({ value, onChange, options, placeholder }: { value: string; onChange: (v: string) => void; options: string[]; placeholder?: string }) {
  const t = useTranslations("dashboard.upload.track.options");
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm outline-none focus:border-[#C30100] transition-colors pe-8"
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o} value={o}>{o && t.has(o) ? t(o) : o}</option>)}
      </select>
      <svg className="absolute end-3 top-1/2 -translate-y-1/2 pointer-events-none text-white/30" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>
    </div>
  );
}

function SearchableRoleSelect({ value, onChange, options, placeholder }: { value: string; onChange: (v: string) => void; options: string[]; placeholder: string }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const t = useTranslations("dashboard.upload.track");

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = options.filter((o) => o.toLowerCase().includes(search.toLowerCase()));

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full text-start bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-sm outline-none focus:border-[#C30100] transition-colors pe-8 truncate"
      >
        {value || <span className="text-white/25">{placeholder}</span>}
      </button>
      <svg className="absolute end-3 top-1/2 -translate-y-1/2 pointer-events-none text-white/30" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>
      {open && (
        <div className="absolute z-50 mt-1 w-full max-h-48 overflow-y-auto rounded-lg bg-[#1A0808] border border-white/10 shadow-xl">
          <div className="sticky top-0 p-2 bg-[#1A0808]">
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("search")}
              className="w-full bg-[#0E0808] border border-white/10 rounded px-3 py-1.5 font-body text-white text-xs outline-none"
            />
          </div>
          {filtered.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => { onChange(o); setOpen(false); setSearch(""); }}
              className="w-full text-start px-4 py-2 font-body text-white/70 text-xs hover:bg-white/5 hover:text-white transition-colors"
            >
              {o}
            </button>
          ))}
          {filtered.length === 0 && <p className="px-4 py-2 font-body text-white/30 text-xs">{t("noMatches")}</p>}
        </div>
      )}
    </div>
  );
}

/* --- Contributor Row ---------------------------------------- */

function ContributorRow({ contributor, roleOptions, onChange, onRemove, canRemove }: {
  contributor: Contributor;
  roleOptions: string[];
  onChange: (patch: Partial<Contributor>) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const t = useTranslations("dashboard.upload.track");
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
      <input
        value={contributor.name}
        onChange={(e) => onChange({ name: e.target.value })}
        placeholder={t("name")}
        className="flex-1 min-w-0 bg-[#0E0808] border border-white/10 rounded-lg px-3 py-2.5 font-body text-white text-sm placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors"
      />
      <div className="w-full sm:w-44 shrink-0">
        <SearchableRoleSelect value={contributor.role} onChange={(v) => onChange({ role: v })} options={roleOptions} placeholder={t("selectRole")} />
      </div>
      {canRemove && (
        <button type="button" onClick={onRemove} className="text-white/30 hover:text-red-400 transition-colors shrink-0 p-1 self-end sm:self-center">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      )}
    </div>
  );
}

/* --- Contributor Section ------------------------------------ */

function ContributorSection({ label, type, contributors, roleOptions, updateContributors }: {
  label: string;
  type: "writers" | "producers" | "performers";
  contributors: Contributor[];
  roleOptions: string[];
  updateContributors: (type: "writers" | "producers" | "performers", list: Contributor[]) => void;
}) {
  const t = useTranslations("dashboard.upload.track");
  const add = () => {
    const newC: Contributor = { id: `${type}_${Date.now()}`, name: "", role: "", type: type.slice(0, -1) as Contributor["type"] };
    updateContributors(type, [...contributors, newC]);
  };

  const update = (idx: number, patch: Partial<Contributor>) => {
    const list = contributors.map((c, i) => i === idx ? { ...c, ...patch } : c);
    updateContributors(type, list);
  };

  const remove = (idx: number) => {
    updateContributors(type, contributors.filter((_, i) => i !== idx));
  };

  return (
    <SectionBox
      label={label}
      actionLabel={t("add")}
      onAction={add}
    >
      {contributors.length === 0 ? (
        <p className="font-body text-white/30 text-xs">{t("noneAdded")}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {contributors.map((c, i) => (
            <ContributorRow
              key={c.id}
              contributor={c}
              roleOptions={roleOptions}
              onChange={(patch) => update(i, patch)}
              onRemove={() => remove(i)}
              canRemove={true}
            />
          ))}
        </div>
      )}
    </SectionBox>
  );
}

/* --- Shared UI primitives ------------------------------------ */

function SectionBox({ label, actionLabel, onAction, noAction, rightLabel, children }: {
  label: string;
  actionLabel?: string;
  onAction?: () => void;
  noAction?: boolean;
  rightLabel?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="border border-dashed border-[#C30100]/25 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="font-body text-white/70 text-xs font-semibold">{label}</p>
        {!noAction && actionLabel && (
          <button onClick={onAction} className="font-body text-[#C30100] text-xs hover:text-red-400 transition-colors">{actionLabel}</button>
        )}
        {rightLabel}
      </div>
      {children}
    </div>
  );
}

/* --- Mini Audio Player (per track) ---------------------------- */
function MiniAudioPlayer({ audioUrl, trackId }: { audioUrl: string; trackId: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) { el.play().catch(() => setPlaying(false)); } else { el.pause(); }
  }, [playing]);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [audioUrl]);

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = audioRef.current;
    if (!el || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    el.currentTime = pct * duration;
  };

  const fmt = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, "0")}`;
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="mt-3">
      <audio
        ref={audioRef}
        src={audioUrl}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime ?? 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration ?? 0)}
        onEnded={() => setPlaying(false)}
        preload="metadata"
      />
      <div className="flex items-center gap-3">
        <button onClick={() => setPlaying(!playing)}
          className="w-7 h-7 rounded-full border border-white/20 flex items-center justify-center text-white/60 hover:text-white transition-colors shrink-0">
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
        <span className="font-body text-white/40 text-[11px] shrink-0 tabular-nums w-16">{fmt(currentTime)} / {fmt(duration)}</span>
        <div className="flex-1 h-1 bg-white/10 rounded-full cursor-pointer relative" onClick={handleSeek}>
          <div className="h-full bg-[#C30100] rounded-full pointer-events-none transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </div>
  );
}

/* -- Track completeness check ----------------------------------- */
function getTrackMissingFields(track: UploadState["tracks"][number]): string[] {
  const missing: string[] = [];
  if (!track.trackTitle?.trim()) missing.push("title");
  if (!track.genre) missing.push("genre");
  if (!track.subGenre) missing.push("subGenre");
  if (!track.explicitContent) missing.push("explicit");
  return missing;
}

/* --- Track Entry (for album/EP track list) -------------------- */
function TrackEntry({ track, index, totalTracks, onEdit, onRemove, onMoveUp, onMoveDown }: {
  track: UploadState["tracks"][number];
  index: number;
  totalTracks: number;
  onEdit: () => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const t = useTranslations("dashboard.upload.track");
  const missingFields = getTrackMissingFields(track).map((k) => t(`missingFields.${k}`));
  const isComplete = missingFields.length === 0;

  return (
    <div className="border border-white/10 rounded-xl overflow-hidden">
      <div className="flex items-center gap-3 p-4">
        {/* Track Number */}
        <div className="flex flex-col items-center gap-1 shrink-0">
          <button onClick={onMoveUp} disabled={index === 0}
            className="text-white/20 hover:text-white/50 disabled:text-white/10 transition-colors">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="18 15 12 9 6 15"/></svg>
          </button>
          <span className="font-heading text-white/60 text-sm w-6 h-6 flex items-center justify-center rounded bg-white/5">{index + 1}</span>
          <button onClick={onMoveDown} disabled={index === totalTracks - 1}
            className="text-white/20 hover:text-white/50 disabled:text-white/10 transition-colors">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
        </div>

        {/* Track Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-body text-white text-sm truncate">{track.trackTitle || t("untitled")}</p>
            {isComplete ? (
              <span className="shrink-0 w-2 h-2 rounded-full bg-green-500" title={t("complete")} />
            ) : (
              <span className="shrink-0 w-2 h-2 rounded-full bg-[#C30100] animate-pulse" title={t("missing", { fields: missingFields.join(", ") })} />
            )}
          </div>
          <div className="flex items-center gap-3 mt-1">
            <span className="font-body text-white/40 text-xs">{track.audioDuration || "0:00"}</span>
            {track.genre && <span className="font-body text-white/30 text-xs">{track.genre}</span>}
            {track.explicitContent === "Yes" && (
              <span className="font-body text-[#C30100] text-[10px] font-semibold bg-[#C30100]/10 px-1.5 py-0.5 rounded">E</span>
            )}
            {!isComplete && (
              <button onClick={onEdit} className="font-body text-[#C30100] text-[10px] font-semibold hover:text-red-400 transition-colors">
                {missingFields.length === 1 ? t("missingOne", { field: missingFields[0] }) : t("missingMany", { count: missingFields.length })}
              </button>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={onEdit} title={t("editTrack")}
            className="p-2 text-white/30 hover:text-[#C30100] transition-colors rounded-lg hover:bg-white/5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button onClick={onRemove} title={t("removeTrack")}
            className="p-2 text-white/30 hover:text-red-400 transition-colors rounded-lg hover:bg-white/5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
          </button>
        </div>
      </div>

      {/* Mini Audio Player */}
      {track.audioUrl && <div className="px-4 pb-4"><MiniAudioPlayer audioUrl={track.audioUrl} trackId={track.id} /></div>}
    </div>
  );
}

/* -- Track Edit Modal ------------------------------------------- */
function TrackEditModal({ track, profiles, primaryArtist, onSave, onClose }: {
  track: UploadState["tracks"][number];
  profiles: ArtistProfile[];
  primaryArtist: string;
  onSave: (patch: Partial<UploadState["tracks"][number]>) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(track.trackTitle);
  const t = useTranslations("dashboard.upload.track");
  const titleRule = useTitleRule();
  const [lyrics, setLyrics] = useState(track.lyrics);
  const [isrc, setIsrc] = useState(track.isrc);
  const [genre, setGenre] = useState(track.genre);
  const [subGenre, setSubGenre] = useState(track.subGenre);
  const [explicit, setExplicit] = useState(track.explicitContent);
  const [isCoverSong, setIsCoverSong] = useState(track.isCoverSong ?? "");
  const [stereoAiUse, setStereoAiUse] = useState(track.stereoAiUse ?? "");
  const [mixedVersion, setMixedVersion] = useState(track.mixedVersion);
  const [contributors, setContributors] = useState(track.contributors);
  const [additionalArtists, setAdditionalArtists] = useState(track.additionalArtists);

  const subGenres = genre ? (GENRE_DATA[genre] ?? []) : [];

  const updateContributors = (type: "writers" | "producers" | "performers", list: Contributor[]) => {
    setContributors((prev) => ({ ...prev, [type]: list }));
  };

  const titleIssue = titleRule(title, [primaryArtist, ...additionalArtists.map((a) => a.name)]);

  const handleSave = () => {
    if (titleIssue) return;
    onSave({
      trackTitle: title,
      lyrics,
      isrc,
      genre,
      subGenre,
      explicitContent: explicit,
      isCoverSong,
      stereoAiUse,
      mixedVersion,
      contributors,
      additionalArtists,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto py-4 sm:py-6 px-3 sm:px-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl rounded-2xl bg-[#1A0808] border border-white/[0.07] my-auto p-4 sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <h3 className="font-heading text-white uppercase text-lg tracking-wide">{track.trackTitle ? t("editTrackNamed", { title: track.trackTitle }) : t("editTrack")}</h3>
          <button onClick={onClose} className="text-white/40 hover:text-white transition-colors">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <div className="flex flex-col gap-5 max-h-[70vh] overflow-y-auto pe-2">
          {/* Track Title */}
          <Field label={t("trackTitle")}>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("trackTitlePlaceholder")} aria-invalid={!!titleIssue}
              className={`w-full bg-[#0E0808] border rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none transition-colors ${titleIssue ? "border-[#C30100]" : "border-white/10 focus:border-[#C30100]"}`} />
            <TitleArtistHint title={title} names={[primaryArtist, ...additionalArtists.map((a) => a.name)]} />
          </Field>

          {/* Mixed Version */}
          <Field label={t("mixedVersion")}>
            <input value={mixedVersion} onChange={(e) => setMixedVersion(e.target.value)} placeholder={t("mixedVersionPlaceholder")}
              className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors" />
          </Field>

          {/* Classification */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={t("explicit")}>
              <DashSelect value={explicit} onChange={setExplicit} options={["Yes", "No", "Clean"]} />
            </Field>
            {/* Per track, not per release: an album can mix covers and originals. */}
            <Field label={t("coverSong")}>
              <DashSelect value={isCoverSong} onChange={setIsCoverSong} options={["", "Yes", "No"]} />
            </Field>
            <Field label={t("stereoAi")}>
              <DashSelect
                value={stereoAiUse ? AI_USE_LABEL[stereoAiUse] ?? "" : ""}
                onChange={(v) => setStereoAiUse(AI_USE_VALUE[v] ?? "")}
                placeholder={t("sameAsRelease")}
                options={["None", "Partial", "Full"]}
              />
            </Field>
            <Field label={t("genre")}>
              <DashSelect value={genre} onChange={(v) => { setGenre(v); setSubGenre(""); }} placeholder={t("selectGenre")} options={GENRE_OPTIONS} />
            </Field>
            <Field label={t("subGenre")}>
              <DashSelect value={subGenre} onChange={setSubGenre} placeholder={subGenres.length ? t("selectSubGenre") : t("selectGenreFirst")} options={subGenres} />
            </Field>
          </div>

          {/* ISRC */}
          <Field label="ISRC">
            <input value={isrc} onChange={(e) => setIsrc(e.target.value)} placeholder={t("isrcAuto")}
              className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors" />
          </Field>

          {/* Additional Artists */}
          <SectionBox
            label={t("additionalArtists")}
            actionLabel="+ Add"
            onAction={() => {
              const newArtist: AdditionalArtist = {
                id: `artist_${Date.now()}_${Math.random()}`,
                name: "",
                artistId: "",
                role: "featuring",
              };
              setAdditionalArtists((prev) => [...prev, newArtist]);
            }}
          >
            {additionalArtists.length === 0 ? (
              <p className="font-body text-white/30 text-xs">{t("noAdditionalArtists")}</p>
            ) : (
              <div className="flex flex-col gap-2">
                {additionalArtists.map((artist) => (
                  <div key={artist.id} className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1 min-w-0">
                      <ArtistSearchInput
                        profiles={profiles}
                        value={artist.name}
                        spotifyId={artist.spotifyId}
                        placeholder={t("artistSearchPlaceholder")}
                        onChange={(name, artistId, spotifyId) => {
                          setAdditionalArtists((prev) =>
                            prev.map((a) => a.id === artist.id ? { ...a, name, artistId: artistId ?? "", spotifyId: spotifyId ?? "" } : a)
                          );
                        }}
                        link={artist.link}
                        onLink={(link, spotifyId) => {
                          setAdditionalArtists((prev) =>
                            prev.map((a) => a.id === artist.id ? { ...a, link, ...(spotifyId ? { spotifyId } : {}) } : a)
                          );
                        }}
                      />
                    </div>
                    <select
                      value={artist.role}
                      onChange={(e) => {
                        setAdditionalArtists((prev) =>
                          prev.map((a) => a.id === artist.id ? { ...a, role: e.target.value as AdditionalArtist["role"] } : a)
                        );
                      }}
                      className="w-full sm:w-36 appearance-none bg-[#0E0808] border border-white/10 rounded-lg px-3 py-2.5 font-body text-white text-xs outline-none focus:border-[#C30100] transition-colors"
                    >
                      <option value="primary">{t("roles.primary")}</option>
                      <option value="featuring">{t("roles.featuring")}</option>
                      <option value="remixer">{t("roles.remixer")}</option>
                    </select>
                    <button type="button" onClick={() => setAdditionalArtists((prev) => prev.filter((a) => a.id !== artist.id))}
                      className="text-white/30 hover:text-[#C30100] transition-colors self-center shrink-0 p-1">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </SectionBox>

          {/* Writers */}
          <ContributorSection label={t("writers")} type="writers" contributors={contributors.writers} roleOptions={WRITER_ROLES} updateContributors={updateContributors} />

          {/* Production */}
          <ContributorSection label={t("production")} type="producers" contributors={contributors.producers} roleOptions={PRODUCTION_ROLES} updateContributors={updateContributors} />

          {/* Performers */}
          <ContributorSection label={t("performers")} type="performers" contributors={contributors.performers} roleOptions={PERFORMER_ROLES} updateContributors={updateContributors} />

          {/* Lyrics */}
          <SectionBox label={t("lyrics")} noAction>
            <textarea value={lyrics} onChange={(e) => setLyrics(e.target.value)} rows={4}
              className="w-full bg-transparent font-body text-white/50 text-sm outline-none resize-none placeholder:text-white/20"
              placeholder={t("lyricsPlaceholder")} />
            <LyricsFix value={lyrics} onFix={setLyrics} />
            <p className="mt-1.5 font-body text-[11px] text-white/35">{t("lyricsHint")}</p>
          </SectionBox>
        </div>

        {/* Actions */}
        <div className="flex gap-3 mt-6 pt-4 border-t border-white/[0.06]">
          <button onClick={onClose}
            className="flex-1 font-heading text-white uppercase text-xs tracking-widest rounded-full border border-white/20 py-3.5 hover:border-white/40 transition-colors">
            Cancel
          </button>
          <button onClick={handleSave} disabled={!!titleIssue}
            className="flex-1 font-heading text-white uppercase text-xs tracking-widest rounded-full border border-[#C30100] bg-transparent hover:bg-[#C30100] py-3.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent">
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}

/* --- Main Component ----------------------------------------- */

interface Props {
  state: UploadState;
  update: (patch: Partial<UploadState>) => void;
  updateTrack: (trackId: string, patch: Partial<UploadState["tracks"][number]>) => void;
  removeTrack: (trackId: string) => void;
  reorderTrack: (fromIndex: number, toIndex: number) => void;
  onBack: () => void;
  onContinue: () => void;
  onSaveDraft?: () => void;
  fieldErrors?: StepFieldErrors;
  clearFieldError?: (key: string) => void;
  /**
   * Edit one track's own fields, even on an album.
   *
   * Set while editing a release: an edit request is attached to a single music_uploads row,
   * and only the top-level fields are submitted. Showing the album track list here would let
   * an artist edit a track whose changes are never sent.
   */
  singleTrackOnly?: boolean;
  /** Which track is being edited, for the heading. */
  trackLabel?: string;
}

export default function UploadTrack({ state, update, updateTrack, removeTrack, reorderTrack, onBack, onContinue, onSaveDraft, fieldErrors = {}, clearFieldError, singleTrackOnly = false, trackLabel }: Props) {
  const audioInputRef = useRef<HTMLInputElement>(null);
  const isSingle = singleTrackOnly || state.releaseType === "single";
  const isMixtape = state.releaseType === "mixtape";
  const t = useTranslations("dashboard.upload.track");
  const titleRule = useTitleRule();
  const singleTitleIssue = titleRule(state.trackTitle, [state.primaryArtist, ...state.additionalArtists.map((a) => a.name)]);
  const releaseLabel = isSingle ? t("releaseLabels.single") : isMixtape ? t("releaseLabels.mixtape") : t("releaseLabels.album");

  /* -- Local state for single mode audio preview ---------------- */
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [tiktokStamp, setTiktokStamp] = useState("");
  const audioElRef = useRef<HTMLAudioElement>(null);

  /* -- Local state for upload progress (album/EP) --------------- */
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [uploadingFileName, setUploadingFileName] = useState<string>("");
  const tracksRef = useRef(state.tracks);
  tracksRef.current = state.tracks;

  /* -- Profiles for artist name input --------------------------- */
  const [profiles, setProfiles] = useState<ArtistProfile[]>([]);

  /* -- Track edit modal ----------------------------------------- */
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const editingTrack = state.tracks.find((t) => t.id === editingTrackId) ?? null;

  useEffect(() => {
    getProfile().then((res) => {
      if (res.error || !res.data) return;
      const raw = res.data as unknown as Record<string, unknown>;
      const list = Array.isArray(raw.profiles) ? raw.profiles : Array.isArray(res.data) ? res.data : Array.isArray(raw.data) ? raw.data : [];
      const mapped = (list as Record<string, unknown>[]).map((p) => ({
        id: String(p.id ?? ""),
        stageName: (p.stage_name ?? p.stageName ?? "") as string,
        fullName: (p.full_name ?? p.fullName ?? "") as string,
        email: (p.email ?? "") as string,
        phone: (p.phone ?? "") as string,
        dob: (p.dob ?? "") as string,
        location: (p.location ?? "") as string,
        bio: (p.bio ?? "") as string,
        instagram: (p.instagram_url ?? p.instagram ?? "") as string,
        twitter: (p.twitter_url ?? p.twitter ?? "") as string,
        facebook: (p.facebook_url ?? p.facebook ?? "") as string,
        tiktok: (p.tiktok_url ?? p.tiktok ?? "") as string,
        youtube: (p.youtube_url ?? p.youtube ?? "") as string,
        appleMusic: (p.apple_music_url ?? p.appleMusic ?? "") as string,
        spotify: (p.spotify_url ?? p.spotify ?? "") as string,
        cover: (p.cover ?? "") as string,
        avatar: (p.profile_image ?? p.spotify_image_url ?? p.avatar_url ?? "/images/avatar-artiste.svg") as string,
      }));
      setProfiles(mapped);
    });
  }, []);

  /* -- Single mode: sync audioUrl with state --------------------
     When a release is reopened for editing there is no local File, only the
     URL of the audio already on S3. Without this the player never appeared
     and the form looked like it was demanding a fresh upload. */
  useEffect(() => {
    if (!audioFile) {
      setAudioUrl(state.audioUrl || null);
      return;
    }

    const url = URL.createObjectURL(audioFile);
    setAudioUrl(url);
    setCurrentTime(0);
    setDuration(0);
    setPlaying(false);
    return () => URL.revokeObjectURL(url);
  }, [audioFile, state.audioUrl]);

  useEffect(() => {
    const el = audioElRef.current;
    if (!el) return;
    if (playing) { el.play().catch(() => setPlaying(false)); } else { el.pause(); }
  }, [playing]);

  /* -- Helpers -------------------------------------------------- */
  const fmt = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, "0")}`;
  };

  const formatDuration = (dur: number) => {
    const m = Math.floor(dur / 60);
    const s = Math.floor(dur % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const subGenres = state.genre ? (GENRE_DATA[state.genre] ?? []) : [];

  const updateContributors = (type: "writers" | "producers" | "performers", list: Contributor[]) => {
    update({ contributors: { ...state.contributors, [type]: list } });
  };

  /*
   * The writer credit is the selected artist's legal (full) name, not their stage name:
   * stores and PROs pay songwriters by legal name. Filled in for them; anything they typed
   * themselves is left alone. Auto-filled entries have ids starting "writer_auto".
   */
  const selectedProfile = profiles.find(
    (p) => state.primaryArtist && (p.stageName === state.primaryArtist || p.fullName === state.primaryArtist)
  );
  const writerName = (selectedProfile?.fullName || state.primaryArtist || "").trim();

  useEffect(() => {
    if (!writerName || !selectedProfile) return;

    // Single: one auto writer, added when there are none, kept in step with the artist.
    const writers = state.contributors.writers;
    if (!isSingle) {
      // Albums keep writers per track; nothing to fill at release level.
    } else if (writers.length === 0) {
      update({ contributors: { ...state.contributors, writers: [{ id: "writer_auto_main", name: writerName, role: "Songwriter", type: "writer" as const }] } });
    } else if (writers.length === 1 && writers[0].id.startsWith("writer_auto") && writers[0].name !== writerName) {
      update({ contributors: { ...state.contributors, writers: [{ ...writers[0], name: writerName }] } });
    }

    // Album: tracks whose writer was filled in automatically follow the artist too.
    state.tracks.forEach((t) => {
      const w = t.contributors?.writers ?? [];
      if (w.length === 1 && w[0].id.startsWith("writer_auto") && w[0].name !== writerName) {
        updateTrack(t.id, { contributors: { ...t.contributors, writers: [{ ...w[0], name: writerName }] } });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writerName, selectedProfile?.id, isSingle]);

  /* -- Single mode: handle audio upload ------------------------- */
  const handleAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAudioFile(file);
    setUploading(true);
    setUploadProgress(null);

    try {
      const result = await uploadAudio(file, (p) => setUploadProgress(p));
      update({
        audioUrl: result.file_url,
        audioKey: result.s3_key,
        audioBucket: result.s3_bucket,
        audioFile: null,
      });

      const metadata = result.metadata as Record<string, unknown> | undefined;
      if (metadata?.duration) {
        const dur = metadata.duration as number;
        update({ audioDuration: formatDuration(dur) });
      }
    } catch (err) {
      console.error("Audio upload failed:", err);
      setAudioFile(null);
      update({ audioFile: null });
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  /* -- Album/EP mode: handle multiple file uploads -------------- */
  const handleAlbumFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const MAX_FILE_SIZE = 500 * 1024 * 1024;
    const oversized = Array.from(files).filter((f) => f.size > MAX_FILE_SIZE);
    if (oversized.length > 0) {
      alert(t("filesTooLarge", { files: oversized.map((f) => f.name).join(", ") }));
      return;
    }

    setUploading(true);
    setUploadProgress(null);

    const fileList = Array.from(files);

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      setUploadingFileName(file.name);
      setUploadProgress(null);

      const trackId = `track_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 8)}`;

      try {
        const result = await uploadAudio(file, (p) => setUploadProgress(p));

        const metadata = result.metadata as Record<string, unknown> | undefined;
        const dur = metadata?.duration ? formatDuration(metadata.duration as number) : "0:00";

        const newTrack: UploadState["tracks"][number] = {
          id: trackId,
          isCoverSong: "",
          trackTitle: stripArtistFromTitle(file.name.replace(/\.[^/.]+$/, "").replace(/_/g, " "), [state.primaryArtist]),
          audioUrl: result.file_url,
          audioKey: result.s3_key,
          audioBucket: result.s3_bucket,
          audioDuration: dur,
          isrc: "",
          lyrics: "",
          genre: state.genre || "",
          subGenre: state.subGenre || "",
          explicitContent: state.explicitContent || "Yes",
          contributors: {
            writers: writerName ? [{ id: `writer_auto_${trackId}`, name: writerName, role: "Songwriter", type: "writer" as const }] : [],
            producers: [],
            performers: state.primaryArtist ? [{ id: `performer_auto_${trackId}`, name: state.primaryArtist, role: "Lead Vocals", type: "performer" as const }] : [],
          },
          additionalArtists: [],
          tiktokTimestamp: 0,
          mixedVersion: "",
        };

        update({ tracks: [...tracksRef.current, newTrack] });
      } catch (err) {
        console.error(`Failed to upload ${file.name}:`, err);
        alert(t("uploadFailed", { file: file.name }));
      }
    }

    setUploading(false);
    setUploadingFileName("");
    setUploadProgress(null);

    // Reset the file input
    if (audioInputRef.current) audioInputRef.current.value = "";
  };

  /* -- Handle seek for single mode player ----------------------- */
  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = audioElRef.current;
    if (!el || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    el.currentTime = pct * duration;
  };

  const setTikTokStampFromCurrent = () => {
    const mins = Math.floor(currentTime / 60);
    const secs = Math.floor(currentTime % 60);
    setTiktokStamp(`${mins}:${String(secs).padStart(2, "0")}`);
    update({ tiktokTimestamp: Math.floor(currentTime) });
  };

  /* -- File input accept attribute ------------------------------ */
  const audioAccept = ".mp3,.wav,.flac,.aac,.ogg,.m4a,audio/mpeg,audio/wav,audio/flac,audio/aac,audio/ogg,audio/mp4";

  return (
    <div className="p-4 sm:p-8 max-h-[90vh] overflow-y-auto">
      {/* Naming the track matters on an album: the request is attached to this one track,
          and the artist needs to see which before they change anything. */}
      <StepHeader
        title={trackLabel ? t("editTrackNamed", { title: trackLabel }) : t("title")}
        subtitle={trackLabel
          ? t("editSubtitle")
          : t("subtitle")}
      />
      <StepProgress current={2} />

      <div className="flex flex-col gap-5">
        {/* Info notice */}
        <div className="border border-dashed border-[#C30100]/30 rounded-xl p-4">
          <p className="font-body text-white/60 text-xs font-semibold mb-2">{t("infoTitle")}</p>
          <ul className="space-y-1">
            {(isSingle
              ? trackLabel
                ? [
                    t("info.editAlone", { title: trackLabel }),
                    t("info.perTrack"),
                    t("info.useReleaseDetails"),
                  ]
                : [
                  t("info.metadata"),
                  t("info.isrc"),
                  t("info.singleOne"),
                ]
              : [
                  t("info.multiple", { type: releaseLabel }),
                  t("info.metadata"),
                  t("info.isrc"),
                  t("info.minTwo", { type: releaseLabel }),
                  t("info.editButton"),
                ]
            ).map((item) => (
              <li key={item} className="flex items-start gap-2 font-body text-white/40 text-xs">
                <span className="text-[#C30100] shrink-0 mt-0.5">·</span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* -- Audio Drop Zone ------------------------------------ */}
        {isSingle ? (
          /* Single mode: existing behavior */
          <>
            <button
              onClick={() => !uploading && audioInputRef.current?.click()}
              disabled={uploading}
              className={[
                "w-full border-2 border-dashed rounded-xl py-10 flex flex-col items-center gap-2 transition-colors",
                fieldErrors.audio ? "border-[#C30100] bg-[#C30100]/5" : (audioFile || state.audioKey || state.audioUrl) ? "border-[#C30100]/60 bg-[#C30100]/5" : "border-white/10 hover:border-white/25",
              ].join(" ")}
            >
              {uploading ? (
                <>
                  <svg className="animate-spin" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#C30100" strokeWidth="2">
                    <path d="M21 12a9 9 0 11-6.219-8.56"/>
                  </svg>
                  <p className="font-body text-white/70 text-sm">{t(uploadProgress?.phase === "processing" ? "checkingFile" : "uploadingFile", { file: audioFile?.name ?? "" })}</p>
                  {uploadProgress && (
                    <div className="w-48 mt-1">
                      <p className="font-body text-white/50 text-xs text-center mb-1">{uploadProgress.phase === "processing" ? t("almostDone") : `${uploadProgress.percentage}%`}</p>
                      <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div className="h-full bg-[#C30100] rounded-full transition-all duration-300" style={{ width: `${uploadProgress.percentage}%` }} />
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <AudioIcon />
                  {/* An existing release already has audio on S3 but no local
                      File, so without this the box read "drop your audio file"
                      and looked like it was demanding a re-upload. */}
                  {audioFile ? (
                    <>
                      <p className="font-body text-white/50 text-sm">{audioFile.name}</p>
                      <p className="font-body text-white/25 text-xs">{t("formats")}</p>
                    </>
                  ) : (state.audioKey || state.audioUrl) ? (
                    <>
                      <p className="font-body text-white/70 text-sm">{t("alreadyUploaded")}</p>
                      <p className="font-body text-white/25 text-xs">{t("replaceHint")}</p>
                    </>
                  ) : (
                    <>
                      <p className="font-body text-white/50 text-sm">{t("dropAudio")}</p>
                      <p className="font-body text-white/25 text-xs">{t("formats")}</p>
                    </>
                  )}
                </>
              )}
            </button>
            {fieldErrors.audio && <p className="font-body text-[#C30100] text-xs mt-1">{fieldErrors.audio}</p>}
            <input ref={audioInputRef} type="file" accept={audioAccept} className="hidden" onChange={handleAudio} />

            {/* A playable file is the only proof people actually trust. The
                text above says the audio is there; this lets them hear it.
                Same player the album track list uses. */}
            {audioUrl && (
              <div className="mt-3 rounded-xl border border-white/[0.08] bg-[#140C0C] p-3">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <p className="font-body text-white/70 text-xs font-medium truncate">
                    {audioFile ? audioFile.name : state.trackTitle || t("currentAudio")}
                  </p>
                  <button
                    onClick={() => !uploading && audioInputRef.current?.click()}
                    className="shrink-0 font-body text-[#C30100] text-xs hover:text-white transition-colors"
                  >
                    Replace
                  </button>
                </div>
                <MiniAudioPlayer audioUrl={audioUrl} trackId="single" />
              </div>
            )}
          </>
        ) : (
          /* Album/EP / Mixtape mode: track list with Add Track button */
          <>
            {/* Hidden file input */}
            <input ref={audioInputRef} type="file" accept={audioAccept} multiple className="hidden" onChange={(e) => handleAlbumFiles(e.target.files)} />

            {/* Uploading indicator */}
            {uploading && (
              <div className="border border-[#C30100]/30 rounded-xl p-4 flex flex-col items-center gap-2">
                <svg className="animate-spin" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#C30100" strokeWidth="2">
                  <path d="M21 12a9 9 0 11-6.219-8.56"/>
                </svg>
                <p className="font-body text-white/70 text-sm">{t(uploadProgress?.phase === "processing" ? "checkingFile" : "uploadingFile", { file: uploadingFileName ?? "" })}</p>
                {uploadProgress && (
                  <div className="w-48 mt-1">
                    <p className="font-body text-white/50 text-xs text-center mb-1">{uploadProgress.phase === "processing" ? t("almostDone") : `${uploadProgress.percentage}%`}</p>
                    <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-[#C30100] rounded-full transition-all duration-300" style={{ width: `${uploadProgress.percentage}%` }} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Track list */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <p className="font-body text-white/70 text-xs font-semibold">{t("tracksHeader", { count: state.tracks.length, type: releaseLabel })}</p>
              </div>

              {state.tracks.length === 0 && !uploading ? (
                <div className="border border-dashed border-white/10 rounded-xl py-8 flex flex-col items-center gap-3">
                  <AudioIcon />
                  <p className="font-body text-white/40 text-sm">{t("noTracks")}</p>
                  <p className="font-body text-white/25 text-xs">{t("noTracksHint")}</p>
                </div>
              ) : (
                state.tracks.map((track, idx) => (
                  <TrackEntry
                    key={track.id}
                    track={track}
                    index={idx}
                    totalTracks={state.tracks.length}
                    onEdit={() => setEditingTrackId(track.id)}
                    onRemove={() => removeTrack(track.id)}
                    onMoveUp={() => idx > 0 && reorderTrack(idx, idx - 1)}
                    onMoveDown={() => idx < state.tracks.length - 1 && reorderTrack(idx, idx + 1)}
                  />
                ))
              )}

              {/* Add Track button */}
              <button
                onClick={() => !uploading && audioInputRef.current?.click()}
                disabled={uploading}
                className="w-full flex items-center justify-center gap-2 font-heading text-white/50 uppercase text-xs tracking-widest rounded-full border border-white/10 py-3.5 hover:border-[#C30100] hover:text-[#C30100] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span className="text-lg leading-none">+</span> {t("addTrack")}
              </button>
            </div>
          </>
        )}

        {/* -- Single mode: hidden audio element + preview -------- */}
        {isSingle && audioUrl && (
          <>
            <audio
              ref={audioElRef}
              src={audioUrl}
              onTimeUpdate={() => setCurrentTime(audioElRef.current?.currentTime ?? 0)}
              onLoadedMetadata={() => {
                const dur = audioElRef.current?.duration ?? 0;
                setDuration(dur);
                update({ audioDuration: formatDuration(dur) });
              }}
              onEnded={() => setPlaying(false)}
              preload="metadata"
            />
          </>
        )}

        {fieldErrors.tracks && <p className="font-body text-[#C30100] text-xs">{fieldErrors.tracks}</p>}

        {/* -- Track Details (single mode) / First track details �-- */}
        {isSingle ? (
          <>
            {/* Single mode: existing track details */}
            <p className="font-body text-white text-sm font-medium mt-2">{t("trackDetails")}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* A single's track title follows its release title (change it on the first
                  step). An album track being edited on its own has a title of its own. */}
              {singleTrackOnly && state.releaseType !== "single" ? (
                <Field label={t("trackTitle")}>
                  <input value={state.trackTitle} onChange={(e) => { update({ trackTitle: e.target.value }); clearFieldError?.("trackTitle"); }}
                    aria-invalid={!!(fieldErrors.trackTitle || singleTitleIssue)}
                    className={`w-full bg-[#0E0808] border rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none transition-colors ${fieldErrors.trackTitle || singleTitleIssue ? "border-[#C30100]" : "border-white/10 focus:border-[#C30100]"}`} />
                  {fieldErrors.trackTitle
                    ? <p className="font-body text-[#C30100] text-xs mt-1">{fieldErrors.trackTitle}</p>
                    : <TitleArtistHint title={state.trackTitle} names={[state.primaryArtist, ...state.additionalArtists.map((a) => a.name)]} />}
                </Field>
              ) : (
                <Field label={t("trackTitle")}>
                  <input value={state.trackTitle} readOnly
                    className="w-full bg-[#0E0808]/50 border border-white/5 rounded-lg px-4 py-3 font-body text-white/50 text-sm cursor-not-allowed" />
                  <p className="font-body text-white/35 text-[11px] mt-1">{t("sameAsReleaseTitle")}</p>
                </Field>
              )}
              <Field label={t("mixedVersion")}>
                <input value={state.mixedVersion} onChange={(e) => update({ mixedVersion: e.target.value })} placeholder={t("mixedVersionPlaceholder")}
                  className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors" />
              </Field>
            </div>

            {/* Artist Details */}
            <SectionBox
              label={t("artistDetails")}
              actionLabel={t("add")}
              onAction={() => {
                const newArtist: AdditionalArtist = {
                  id: `artist_${Date.now()}_${Math.random()}`,
                  name: "",
                  artistId: "",
                  role: "featuring",
                };
                update({ additionalArtists: [...state.additionalArtists, newArtist] });
              }}
            >
              {state.additionalArtists.length === 0 ? (
                <p className="font-body text-white/30 text-xs">
                  Add other primary artists, featured artists, or remixers.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {state.additionalArtists.map((artist) => (
                    <div key={artist.id} className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1 min-w-0">
                        <ArtistSearchInput
                          profiles={profiles}
                          value={artist.name}
                          spotifyId={artist.spotifyId}
                          placeholder={t("artistSearchPlaceholder")}
                          onChange={(name, artistId, spotifyId) => {
                            update({
                              additionalArtists: state.additionalArtists.map((a) =>
                                a.id === artist.id ? { ...a, name, artistId: artistId ?? "", spotifyId: spotifyId ?? "" } : a
                              ),
                            });
                          }}
                          link={artist.link}
                          onLink={(link, spotifyId) => {
                            update({
                              additionalArtists: state.additionalArtists.map((a) =>
                                a.id === artist.id ? { ...a, link, ...(spotifyId ? { spotifyId } : {}) } : a
                              ),
                            });
                          }}
                        />
                      </div>
                      <select
                        value={artist.role}
                        onChange={(e) => {
                          update({
                            additionalArtists: state.additionalArtists.map((a) =>
                              a.id === artist.id ? { ...a, role: e.target.value as AdditionalArtist["role"] } : a
                            ),
                          });
                        }}
                        className="w-full sm:w-36 appearance-none bg-[#0E0808] border border-white/10 rounded-lg px-3 py-2.5 font-body text-white text-xs outline-none focus:border-[#C30100] transition-colors"
                      >
                        <option value="primary">{t("roles.primary")}</option>
                        <option value="featuring">{t("roles.featuring")}</option>
                        <option value="remixer">{t("roles.remixer")}</option>
                      </select>
                      <button type="button" onClick={() => {
                        update({ additionalArtists: state.additionalArtists.filter((a) => a.id !== artist.id) });
                      }} className="text-white/30 hover:text-[#C30100] transition-colors self-center shrink-0 p-1">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </SectionBox>

            {/* Classification */}
            <SectionBox label={t("classification")} noAction>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                <Field label={t("explicit")}>
                  <DashSelect value={state.explicitContent} onChange={(v) => { update({ explicitContent: v }); clearFieldError?.("explicit"); }} options={["Yes", "No", "Clean"]} />
                  {fieldErrors.explicit && <p className="font-body text-[#C30100] text-xs mt-1">{fieldErrors.explicit}</p>}
                </Field>
                {/* Singles answer here; album tracks answer in their own editor. */}
                <Field label={t("coverSong")}>
                  <DashSelect value={state.isCoverSong} onChange={(v) => update({ isCoverSong: v })} options={["", "Yes", "No"]} />
                </Field>
                <Field label={t("genre")}>
                  <DashSelect value={state.genre} onChange={(v) => { update({ genre: v, subGenre: "" }); clearFieldError?.("genre"); }} placeholder={t("selectGenre")} options={GENRE_OPTIONS} />
                  {fieldErrors.genre && <p className="font-body text-[#C30100] text-xs mt-1">{fieldErrors.genre}</p>}
                </Field>
                <Field label={t("subGenre")}>
                  <DashSelect value={state.subGenre} onChange={(v) => { update({ subGenre: v }); clearFieldError?.("subGenre"); }} placeholder={subGenres.length ? t("selectSubGenre") : t("selectGenreFirst")} options={subGenres} />
                  {fieldErrors.subGenre && <p className="font-body text-[#C30100] text-xs mt-1">{fieldErrors.subGenre}</p>}
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label={t("recordedYear")}>
                  <DashSelect value={state.recordedYear} onChange={(v) => update({ recordedYear: v })} options={YEARS} />
                </Field>
                {/* Stores need this before a release can go out, so it is asked for here
                    rather than chased later. */}
                <Field label={t("recordedIn")}>
                  <DashSelect
                    value={optionFromCountryCode(state.recordingCountry)}
                    onChange={(v) => update({ recordingCountry: countryCodeFromOption(v) })}
                    options={RECORDING_COUNTRY_OPTIONS}
                  />
                </Field>
                <Field label="ISRC">
                  <input value={state.isrc} onChange={(e) => update({ isrc: e.target.value })} placeholder={t("isrcAuto")}
                    className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors" />
                </Field>
                <Field label={t("stereoAi")}>
                  <DashSelect
                    value={AI_USE_LABEL[state.stereoAiUse] ?? "None"}
                    onChange={(v) => update({ stereoAiUse: AI_USE_VALUE[v] ?? "None" })}
                    options={["None", "Partial", "Full"]}
                  />
                </Field>
              </div>
            </SectionBox>

            {/* Writers */}
            <ContributorSection label={t("writers")} type="writers" contributors={state.contributors.writers} roleOptions={WRITER_ROLES} updateContributors={updateContributors} />
            {fieldErrors.writers && <p className="font-body text-[#C30100] text-xs mt-1">{fieldErrors.writers}</p>}

            {/* Production */}
            <ContributorSection label={t("production")} type="producers" contributors={state.contributors.producers} roleOptions={PRODUCTION_ROLES} updateContributors={updateContributors} />

            {/* Performers */}
            <ContributorSection label={t("performers")} type="performers" contributors={state.contributors.performers} roleOptions={PERFORMER_ROLES} updateContributors={updateContributors} />
            {fieldErrors.performers && <p className="font-body text-[#C30100] text-xs mt-1">{fieldErrors.performers}</p>}

            {/* Lyrics */}
            <SectionBox label={t("lyrics")} noAction rightLabel={<DashSelect value="English" onChange={() => {}} options={["English", "Yoruba", "French"]} />}>
              <textarea value={state.lyrics} onChange={(e) => update({ lyrics: e.target.value })} rows={4}
                className="w-full bg-transparent font-body text-white/50 text-sm outline-none resize-none placeholder:text-white/20"
                placeholder={t("lyricsPlaceholder")} />
              <LyricsFix value={state.lyrics} onFix={(l) => update({ lyrics: l })} />
              <p className="mt-1.5 font-body text-[11px] text-white/35">{t("lyricsHint")}</p>
            </SectionBox>

            {/* Audio Preview */}
            <SectionBox label={t("audioPreview")} noAction>
              {!audioFile ? (
                <p className="font-body text-white/30 text-xs">{t("audioPreviewHint")}</p>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <button onClick={() => setPlaying(!playing)}
                      className="w-8 h-8 rounded-full border border-white/20 flex items-center justify-center text-white/60 hover:text-white transition-colors shrink-0">
                      {playing ? <PauseIcon /> : <PlayIcon />}
                    </button>
                    <div className="flex-1 flex items-center gap-2">
                      <span className="font-body text-white/40 text-xs shrink-0 tabular-nums">{fmt(currentTime)} / {fmt(duration)}</span>
                      <div className="flex-1 h-1.5 bg-white/10 rounded-full cursor-pointer relative" onClick={handleSeek}>
                        <div className="h-full bg-[#C30100] rounded-full pointer-events-none transition-all" style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                    <button className="text-white/30 hover:text-white/50 transition-colors"><VolumeIcon /></button>
                  </div>
                  <button onClick={setTikTokStampFromCurrent}
                    className="w-full mt-4 font-heading text-white uppercase text-xs tracking-widest rounded-full border border-[#C30100] py-3 hover:bg-[#C30100] transition-colors">
                    Set Current Time as TikTok Stamp
                  </button>
                </>
              )}
            </SectionBox>

            {/* TikTok Timestamp */}
            <SectionBox label={t("tiktok")} noAction>
              <p className="font-body text-white/30 text-xs mb-2">
                {t("tiktokHint")}
              </p>
              <input value={tiktokStamp} onChange={(e) => setTiktokStamp(e.target.value)} placeholder="0:00"
                className="w-24 bg-transparent border-b border-white/20 font-body text-white text-sm outline-none pb-1 placeholder:text-white/25" />
            </SectionBox>
          </>
        ) : (
          /* Album/EP mode: shared classification (optional, can be overridden per track) */
          <>
            <SectionBox label={t("sharedClassification")} noAction>
              <p className="font-body text-white/30 text-xs mb-3">
                {t("sharedClassificationHint", { type: releaseLabel })}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                <Field label={t("explicit")}>
                  <DashSelect value={state.explicitContent} onChange={(v) => { update({ explicitContent: v }); clearFieldError?.("explicit"); }} options={["Yes", "No", "Clean"]} />
                  {fieldErrors.explicit && <p className="font-body text-[#C30100] text-xs mt-1">{fieldErrors.explicit}</p>}
                </Field>
                <Field label={t("genre")}>
                  <DashSelect value={state.genre} onChange={(v) => { update({ genre: v, subGenre: "" }); clearFieldError?.("genre"); }} placeholder={t("selectGenre")} options={GENRE_OPTIONS} />
                  {fieldErrors.genre && <p className="font-body text-[#C30100] text-xs mt-1">{fieldErrors.genre}</p>}
                </Field>
                <Field label={t("subGenre")}>
                  <DashSelect value={state.subGenre} onChange={(v) => { update({ subGenre: v }); clearFieldError?.("subGenre"); }} placeholder={subGenres.length ? t("selectSubGenre") : t("selectGenreFirst")} options={subGenres} />
                  {fieldErrors.subGenre && <p className="font-body text-[#C30100] text-xs mt-1">{fieldErrors.subGenre}</p>}
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={t("recordedYear")}>
                  <DashSelect value={state.recordedYear} onChange={(v) => update({ recordedYear: v })} options={YEARS} />
                </Field>
                {/* Stores need this before a release can go out, so it is asked for here
                    rather than chased later. */}
                <Field label={t("recordedIn")}>
                  <DashSelect
                    value={optionFromCountryCode(state.recordingCountry)}
                    onChange={(v) => update({ recordingCountry: countryCodeFromOption(v) })}
                    options={RECORDING_COUNTRY_OPTIONS}
                  />
                </Field>
                <Field label={t("stereoAi")}>
                  <DashSelect
                    value={AI_USE_LABEL[state.stereoAiUse] ?? "None"}
                    onChange={(v) => update({ stereoAiUse: AI_USE_VALUE[v] ?? "None" })}
                    options={["None", "Partial", "Full"]}
                  />
                </Field>
              </div>
            </SectionBox>

            <p className="font-body text-white/40 text-xs text-center py-2">
              Click the edit button on each track above to set track-specific metadata (title, lyrics, genre, ISRC, contributors).
            </p>
          </>
        )}
      </div>

      <div className="mt-8">
        <StepActions onBack={onBack} onSaveDraft={onSaveDraft} onContinue={onContinue} />
      </div>

      {/* -- Track Edit Modal ------------------------------------ */}
      {editingTrack && (
        <TrackEditModal
          track={editingTrack}
          profiles={profiles}
          primaryArtist={state.primaryArtist}
          onSave={(patch) => updateTrack(editingTrack.id, patch)}
          onClose={() => setEditingTrackId(null)}
        />
      )}
    </div>
  );
}

/* --- Icon helpers -------------------------------------------- */

function AudioIcon() { return <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-white/30"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>; }
function PlayIcon() { return <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>; }
function PauseIcon() { return <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>; }
function VolumeIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 010 7.07"/></svg>; }
