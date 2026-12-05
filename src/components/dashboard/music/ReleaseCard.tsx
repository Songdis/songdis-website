"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { normaliseStatus, releaseTypeKey, statusConfigFor, statusMessageKey } from "@/lib/music/status";
import Image from "next/image";
import { isTakedownEligible, type NormalisedRelease } from "@/lib/hooks/useMusic";
import { useToast, Toaster } from "@/components/dashboard/press-kit/primitives";

interface ReleaseCardProps {
  release: NormalisedRelease;
  onView: (r: NormalisedRelease) => void;
  onEdit: (r: NormalisedRelease) => void;
  onTakedown: (r: NormalisedRelease) => void;
  /** Set when this release has a private listening link - see usePrivateLinks. */
  privateLinkUrl?: string;
}

export default function ReleaseCard({ release, onView, onEdit, onTakedown, privateLinkUrl }: ReleaseCardProps) {
  // Both go through the normaliser: the raw value may be "Live", "Needdoc" or "Taken Down".
  const rawStatus = normaliseStatus(release.status);
  const status = statusConfigFor(release.status);
  const takedownEligible = isTakedownEligible(release.releaseDateIso);
  const { toast, show } = useToast();
  const note = rawStatus === "need_documentation" ? release.documentationNote : null;
  const [noteOpen, setNoteOpen] = useState(false);
  const t = useTranslations("dashboard.music");
  const statusKey = statusMessageKey(release.status);

  return (
    <>
    {noteOpen && note && <NoteDialog title={release.title} note={note} onClose={() => setNoteOpen(false)} onView={() => { setNoteOpen(false); onView(release); }} />}
    <div
      className="rounded-xl overflow-hidden bg-[#180F0F] border border-white/[0.06] flex flex-col cursor-pointer hover:border-white/[0.12] transition-all duration-200 group"
      onClick={() => onView(release)}
    >
      <div className="relative aspect-square w-full overflow-hidden bg-[#0E0808]">
        {release.cover ? (
          <Image
            src={release.cover}
            alt={release.title}
            fill
            className="object-cover object-center transition-transform duration-300 group-hover:scale-105"
            unoptimized
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <MusicNoteIcon />
          </div>
        )}
        {/*
          A release with a private listening link wears the headphones. It opens the link
          itself rather than a manage sheet: the common move is to check what the person you
          sent it to is actually seeing. Managing it lives in the release detail.
        */}
        {/* A note from the team (Need Documentation): the message icon opens it. */}
        {note && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setNoteOpen(true); }}
            title={t("card.teamMessage")}
            aria-label={t("card.readTeamMessage")}
            className="absolute top-2.5 left-2.5 w-8 h-8 rounded-full flex items-center justify-center bg-yellow-400 text-black hover:bg-yellow-300 transition-colors shadow-lg"
          >
            <MessageIcon />
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#C30100] border-2 border-[#180F0F]" />
          </button>
        )}
        {/* No listening link while the release needs documentation: it can't go out yet. */}
        {privateLinkUrl && rawStatus !== "need_documentation" && (
          <a
            href={privateLinkUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            title={t("card.openPrivateLink")}
            aria-label={t("card.openPrivateLink")}
            className="absolute top-2.5 left-2.5 w-8 h-8 rounded-full flex items-center justify-center bg-black/55 text-white/80 hover:text-white hover:bg-[#C30100] transition-colors"
            style={{ backdropFilter: "blur(8px)" }}
          >
            <HeadphoneIcon />
          </a>
        )}

        <div
          className="absolute top-2.5 right-2.5 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-body font-medium"
          style={{ color: status.color, backgroundColor: status.bg, backdropFilter: "blur(8px)" }}
        >
          {rawStatus === "live" && (
            <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse shrink-0" />
          )}
          {rawStatus === "need_documentation" && (
            <div className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse shrink-0" />
          )}
          {rawStatus === "rejected" && (
            <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse shrink-0" />
          )}
          {rawStatus === "takedown" && (
            <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse shrink-0" />
          )}
          {rawStatus === "pending" && (
            <div className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />
          )}
          {rawStatus === "delivered" && (
            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
          )}
          {statusKey ? t(`status.${statusKey}`) : status.label}
        </div>
      </div>

      <div className="p-3 flex flex-col gap-2 flex-1">
        <div>
          <p className="font-heading text-white uppercase text-xs tracking-wide truncate">{release.title}</p>
          <p className="font-body text-white/50 text-[11px] mt-0.5 truncate">{release.artist}</p>
        </div>

        <div className="flex items-center justify-between">
          <span className="font-body text-[10px] rounded-full px-2 py-0.5" style={{ color: "#C30100", backgroundColor: "rgba(195,1,0,0.15)" }}>
            {t(`types.${releaseTypeKey(release.type)}`)}
          </span>
          <span className="font-body text-white/40 text-[10px] flex items-center gap-1">
            <MusicNoteSmallIcon />
            {t("card.tracks", { count: release.trackCount })}
          </span>
        </div>

        <div className="flex flex-col gap-2 pt-2 border-t border-white/[0.05]" onClick={(e) => e.stopPropagation()}>
          <span className="font-body text-white/40 text-[10px] flex items-center gap-1">
            <CalendarIcon />
            {release.releaseDate}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={(e) => { e.stopPropagation(); onEdit(release); }}
              className="flex items-center gap-1 font-body text-white/60 text-[10px] hover:text-white border border-white/10 hover:border-white/30 rounded-full px-2 py-1 transition-colors"
            >
              <EditIcon /> <span className="hidden sm:inline">{t("card.edit")}</span>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (takedownEligible) onTakedown(release);
                else show(t("card.takedownLocked"), "bad");
              }}
              title={takedownEligible ? undefined : t("card.takedownLockedShort")}
              aria-disabled={!takedownEligible}
              className={[
                "flex items-center gap-1 font-body text-[10px] rounded-full px-2 py-1 transition-colors",
                takedownEligible ? "" : "opacity-40 cursor-pointer",
              ].join(" ")}
              style={takedownEligible
                ? { color: "#C30100", backgroundColor: "rgba(195,1,0,0.10)", border: "1px solid rgba(195,1,0,0.25)" }
                : { color: "rgba(255,255,255,0.35)", border: "1px solid rgba(255,255,255,0.15)" }}
            >
              <TakedownIcon /> <span className="hidden sm:inline">{t("card.takedown")}</span>
            </button>
          </div>
        </div>
      </div>

      <Toaster toast={toast} />
    </div>
    </>
  );
}

/** The team's Need Documentation note, opened from the message icon on the card. */
function NoteDialog({ title, note, onClose, onView }: {
  title: string;
  note: { note: string; at: string | null };
  onClose: () => void;
  onView: () => void;
}) {
  const t = useTranslations("dashboard.music");
  const format = useFormatter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4" role="dialog" aria-modal="true" aria-label={t("card.teamMessage")}>
      <div aria-hidden className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl bg-[#1A0808] border border-yellow-500/30 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-full bg-yellow-400 text-black flex items-center justify-center shrink-0"><MessageIcon /></div>
          <div className="min-w-0">
            <p className="font-body text-yellow-400 text-xs font-semibold uppercase tracking-wider">{t("card.actionNeeded")}</p>
            <p className="font-body text-white/60 text-xs truncate">{title}</p>
          </div>
        </div>
        <p className="font-body text-white/85 text-sm leading-relaxed whitespace-pre-wrap break-words">{note.note}</p>
        {note.at && (
          <p className="font-body text-white/35 text-xs mt-3">
            {t("card.fromTeam", { date: format.dateTime(new Date(note.at), { day: "numeric", month: "short", year: "numeric" }) })}
          </p>
        )}
        <div className="flex flex-col sm:flex-row gap-2 mt-5">
          <button onClick={onView} className="flex-1 font-heading text-white uppercase text-[11px] tracking-widest rounded-full bg-[#C30100] py-3 hover:bg-[#a00100] transition-colors">
            {t("card.openRelease")}
          </button>
          <button onClick={onClose} className="flex-1 font-heading text-white uppercase text-[11px] tracking-widest rounded-full border border-white/20 py-3 hover:border-white/40 transition-colors">
            {t("close")}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface DraftCardRelease {
  id: string | number;
  title: string;
  artist: string;
  cover: string;
  type: string;
  releaseDate?: string;
  upc?: string;
  tracks?: unknown[];
  trackCount?: number;
  [key: string]: unknown;
}

export function DraftCard({
  release,
  onContinue,
  onDelete,
}: {
  release: DraftCardRelease;
  onContinue: (r: DraftCardRelease) => void;
  onDelete?: () => void;
}) {
  const t = useTranslations("dashboard.music");
  return (
    <div className="rounded-xl overflow-hidden bg-[#180F0F] border border-white/[0.06] flex flex-col">
      <div className="relative aspect-square w-full overflow-hidden bg-[#0E0808]">
        {release.cover ? (
          <Image
            src={release.cover}
            alt={release.title}
            fill
            className="object-cover object-center"
            unoptimized
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <MusicNoteIcon />
          </div>
        )}
        <div
          className="absolute top-2.5 right-2.5 font-body text-[10px] rounded-full px-2.5 py-1"
          style={{ color: "#fff", backgroundColor: "rgba(255,255,255,0.15)", backdropFilter: "blur(8px)" }}
        >
          {t("status.draft")}
        </div>
      </div>

      <div className="p-3 flex flex-col gap-2 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-heading text-white uppercase text-xs tracking-wide truncate">{release.title}</p>
            <p className="font-body text-white/50 text-[11px] mt-0.5 truncate">{release.artist}</p>
          </div>
          <p className="font-body text-white/30 text-[10px] shrink-0 mt-0.5">UPC: {release.upc}</p>
        </div>

        <div className="flex items-center justify-between">
          <span className="font-body text-[10px] rounded-full px-2 py-0.5" style={{ color: "#C30100", backgroundColor: "rgba(195,1,0,0.15)" }}>
            {t(`types.${releaseTypeKey(release.type)}`)}
          </span>
          <span className="font-body text-white/40 text-[10px] flex items-center gap-1">
            <MusicNoteSmallIcon /> {t("card.tracks", { count: release.tracks?.length ?? 1 })}
          </span>
        </div>

        <div className="flex gap-2 mt-1">
          <button
            onClick={() => onContinue(release)}
            className="flex-1 font-body text-white/60 text-[10px] border border-white/10 hover:border-white/25 rounded-lg py-2 flex items-center justify-center gap-1.5 transition-colors hover:text-white"
          >
            <EditIcon /> {t("card.continue")}
          </button>
          {onDelete && (
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              className="font-body text-[10px] rounded-lg px-3 py-2 flex items-center justify-center transition-colors"
              style={{ color: "#C30100", backgroundColor: "rgba(195,1,0,0.08)", border: "1px solid rgba(195,1,0,0.20)" }}
            >
              <TakedownIcon />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function MessageIcon() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>; }
function HeadphoneIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 18v-6a9 9 0 0118 0v6"/><path d="M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z"/></svg>; }
function MusicNoteIcon() { return <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>; }
function MusicNoteSmallIcon() { return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>; }
function CalendarIcon() { return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>; }
function EditIcon() { return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>; }
function TakedownIcon() { return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>; }