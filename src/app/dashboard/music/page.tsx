"use client";

import { useState, useMemo, useEffect } from "react";
import { useTranslations } from "next-intl";
import { usePrivateLinks } from "@/lib/hooks/usePrivateLinks";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ReleaseCard, { DraftCard } from "@/components/dashboard/music/ReleaseCard";
import UploadModal from "@/components/dashboard/upload/UploadModal";
import EditRequestsList from "@/components/dashboard/music/EditRequestsList";
import {
  TakedownModal,
  SuccessModal,
} from "@/components/dashboard/music/MusicModals";
import {
  useMusic,
  useDrafts,
  useRequestTakedown,
  useMusicStats,
  type NormalisedRelease,
} from "@/lib/hooks/useMusic";
import { ReleaseDetailModal } from "@/components/dashboard/music/ReleaseDetailModal";

type Tab = "releases" | "draft" | "edit-history";
type ModalState =
  | { type: "detail"; release: NormalisedRelease }
  /**
   * `track` is set when the artist pressed Edit on one track of an album. The request is
   * then opened against that track's own row, which is what the API attaches it to.
   */
  | { type: "edit"; release: NormalisedRelease; track?: { id: number; title: string } }
  | { type: "takedown"; release: NormalisedRelease }
  | { type: "edit-success" }
  | { type: "takedown-success" }
  | null;

function StatCard({ label, value, icon, highlight }: {
  label: string; value: number; icon: React.ReactNode; highlight?: boolean;
}) {
  return (
    <div className={["rounded-xl border p-4 flex flex-col gap-3 relative overflow-hidden",
      highlight ? "border-[#C30100]/40 bg-[#C30100]/10" : "border-white/[0.06] bg-[#180F0F]"].join(" ")}>
      <div className="flex items-center justify-between">
        <p className="font-body text-white/60 text-xs">{label}</p>
        <div className="w-12 h-12 rounded-lg flex items-center justify-center text-white/40">{icon}</div>
      </div>
      <p className="font-heading text-white text-3xl font-bold">{value}</p>
      {highlight && (
        <div aria-hidden className="absolute bottom-0 end-0 w-24 h-24 pointer-events-none"
          style={{ background: "radial-gradient(circle at bottom right, rgba(195,1,0,0.4) 0%, transparent 70%)", filter: "blur(12px)" }} />
      )}
    </div>
  );
}

function FilterDropdown({ value, options, onChange }: {
  value: string; options: { label: string; value: string }[]; onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)}
        className="flex items-center gap-2 font-body text-white/70 text-xs border border-white/10 bg-[#0E0808] rounded-lg px-3 py-2 hover:border-white/20 transition-colors">
        {current?.label}
        <ChevronIcon />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute end-0 top-full mt-1 z-20 bg-[#1A0808] border border-white/[0.08] rounded-xl overflow-hidden shadow-xl min-w-[160px]">
            {options.map((opt) => (
              <button key={opt.value} onClick={() => { onChange(opt.value); setOpen(false); }}
                className={["w-full text-start px-4 py-2.5 font-body text-sm transition-colors hover:bg-white/[0.05]",
                  opt.value === value ? "text-white" : "text-white/60"].join(" ")}>
                {opt.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function YourMusicPage() {
  const [tab, setTab] = useState<Tab>("releases");
  const [modal, setModal] = useState<ModalState>(null);
  // Loaded once for the whole grid: a request per card would be dozens of calls.
  const privateLinks = usePrivateLinks();
  const [continueDraftId, setContinueDraftId] = useState<number | undefined>(undefined);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = Number(params.get("draft"));
    if (!Number.isInteger(id) || id <= 0) return;
    params.delete("draft");
    const rest = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
    const timer = setTimeout(() => {
      setTab("draft");
      setContinueDraftId(id);
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  const [draftToDelete, setDraftToDelete] = useState<{ id: number; title: string } | null>(null);
  const [deletingDraft, setDeletingDraft] = useState(false);
  const [draftDeleteError, setDraftDeleteError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterSort, setFilterSort] = useState("latest");
  const [filterStatus, setFilterStatus] = useState("all");

  const { releases, isLoading: releasesLoading, refresh: refreshReleases } = useMusic();
  const { drafts, isLoading: draftsLoading, remove: removeDraft, refresh: refreshDrafts } = useDrafts();
  const { submit: submitTakedown, isLoading: takedownLoading } = useRequestTakedown();
  const stats = useMusicStats(releases);


  const [revisionStats, setRevisionStats] = useState({ total: 0, pending: 0, approved: 0 });

  const filteredReleases = useMemo(() => {
    let list = [...releases];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((r) => r.title.toLowerCase().includes(q) || r.artist.toLowerCase().includes(q));
    }
    if (filterType !== "all") list = list.filter((r) => r.type === filterType);
    if (filterStatus !== "all") list = list.filter((r) => r.status?.toLowerCase().replace(/\s+/g, "_") === filterStatus);
    if (filterSort === "oldest") list.reverse();
    return list;
  }, [releases, search, filterType, filterSort, filterStatus]);

  const closeModal = () => setModal(null);
  const t = useTranslations("dashboard.music");
  const tTabs: Record<Tab, string> = { releases: t("tabs.releases"), draft: t("tabs.draft"), "edit-history": t("tabs.editHistory") };


  return (
    <DashboardLayout pageTitle={t("pageTitle")}>
      <div className="flex flex-col gap-5">

        {/* Stats row */}
        {tab === "edit-history" ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label={t("stats.totalRequests")} value={revisionStats.total}    icon={<MusicNoteIcon />} highlight />
            <StatCard label={t("stats.awaitingReview")} value={revisionStats.pending} icon={<PendingIcon />} />
            <StatCard label={t("stats.approved")}value={revisionStats.approved} icon={<CheckCircleIcon />} />
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label={t("stats.totalReleases")} value={releasesLoading ? 0 : stats.totalReleases} icon={<MusicNoteIcon />} highlight />
            <StatCard label={t("status.live")}value={releasesLoading ? 0 : stats.live}           icon={<LiveIcon />} />
            <StatCard label={t("stats.singles")}value={releasesLoading ? 0 : stats.singles}        icon={<TrackIcon />} />
            <StatCard label={t("stats.albumsEps")}value={releasesLoading ? 0 : stats.albumsEps}      icon={<CheckCircleIcon />} />
          </div>
        )}

        {/* Tab nav */}
        <div className="flex items-center gap-4 sm:gap-6 border-b border-white/[0.06] overflow-x-auto">
          {(["releases", "draft", "edit-history"] as Tab[]).map((k) => (
            <button key={k} onClick={() => setTab(k)}
              className={["font-heading uppercase text-sm tracking-wide pb-3 border-b-2 transition-all whitespace-nowrap",
                tab === k ? "text-white border-white" : "text-white/40 border-transparent hover:text-white/70"].join(" ")}>
              {tTabs[k]}
            </button>
          ))}
        </div>

        {/* RELEASES TAB */}
        {tab === "releases" && (
          <>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 rounded-xl border border-dashed border-[#C30100]/30 bg-[#0E0808] px-3 sm:px-4 py-3">
              <SearchIcon />
              <input value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder={t("searchReleases")}
                className="flex-1 bg-transparent font-body text-white text-sm placeholder:text-white/30 outline-none min-w-[120px]" />
              <FilterDropdown value={filterType} onChange={setFilterType}
                options={[{ label: t("filters.allTypes"), value: "all" }, { label: t("stats.singles"), value: "single" }, { label: t("filters.albumEps"), value: "album_ep" }]} />
              <FilterDropdown value={filterSort} onChange={setFilterSort}
                options={[{ label: t("filters.latest"), value: "latest" }, { label: t("filters.oldest"), value: "oldest" }]} />
              <FilterDropdown value={filterStatus} onChange={setFilterStatus}
                options={[
                  { label: t("filters.allStatus"), value: "all" },
                  { label: t("status.live"), value: "live" },
                  { label: t("status.pending"), value: "pending" },
                  { label: t("status.delivered"), value: "delivered" },
                  { label: t("status.distributed"), value: "distributed" },
                  { label: t("status.needDocumentation"), value: "need_documentation" },
                  { label: t("status.rejected"), value: "rejected" },
                  { label: t("status.takedown"), value: "takedown" },
                ]} />
            </div>
            {releasesLoading ? (
              <div className="flex items-center justify-center py-16">
                <p className="font-body text-white/30 text-sm">{t("loadingReleases")}</p>
              </div>
            ) : filteredReleases.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16">
                <p className="font-body text-white/30 text-sm">{t("noReleases")}</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredReleases.map((release) => (
                  <ReleaseCard
                    key={release.id}
                    release={release}
                    onView={(r) => setModal({ type: "detail", release: r })}
                    onEdit={(r) => setModal({ type: "edit", release: r })}
                    onTakedown={(r) => setModal({ type: "takedown", release: r })}
                    privateLinkUrl={privateLinks.byRelease.get(Number(release.id))?.url}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* DRAFT TAB */}
        {tab === "draft" && (
          <>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 rounded-xl border border-dashed border-[#C30100]/30 bg-[#0E0808] px-3 sm:px-4 py-3">
              <SearchIcon />
              <input placeholder={t("searchDrafts")} className="flex-1 bg-transparent font-body text-white text-sm placeholder:text-white/30 outline-none" />
              <FilterDropdown value="latest" onChange={() => {}}
                options={[{ label: t("filters.latest"), value: "latest" }, { label: t("filters.oldest"), value: "oldest" }]} />
            </div>

            {draftsLoading ? (
              <div className="flex items-center justify-center py-16">
                <p className="font-body text-white/30 text-sm">{t("loadingDrafts")}</p>
              </div>
            ) : drafts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16">
                <p className="font-body text-white/30 text-sm">{t("noDrafts")}</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {drafts.map((draft) => {
                  const raw = draft as unknown as Record<string, unknown>;
                  const cover = (raw.artwork_url as string)
                    ?? (draft.form_data?.albumArtPreview as string)
                    ?? "";

                  return (
                    <DraftCard
                      key={raw.draft_id as string ?? draft.id}
                      release={{
                        id: String(raw.draft_id ?? draft.id),
                        title: (raw.release_title as string)
                          ?? (draft.form_data?.releaseTitle as string)
                          ?? t("untitledDraft"),
                        artist: (raw.primary_artist as string)
                          ?? (draft.form_data?.primaryArtist as string)
                          ?? "",
                        cover,
                        status: "draft",
                        type: (raw.upload_type as string ?? draft.upload_type ?? "")
                          .toLowerCase().includes("single") ? "single" : "album_ep",
                        releaseDate: "",
                        streams: 0,
                        earnings: 0,
                        platforms: [],
                      }}
                      onContinue={() => setContinueDraftId(Number(raw.draft_id ?? draft.id))}
                      onDelete={() => {
                        setDraftDeleteError(null);
                        setDraftToDelete({
                          // The id lives on raw.draft_id, as onContinue above
                          // already assumes — draft.id is undefined here, and
                          // sending it produced a literal "undefined" in the URL.
                          id: Number(raw.draft_id ?? draft.id),
                          title: (raw.release_title as string)
                            ?? (draft.form_data?.releaseTitle as string)
                            ?? t("thisDraft"),
                        });
                      }}
                    />
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* EDIT HISTORY TAB */}
        {tab === "edit-history" && (
          <EditRequestsList onChanged={refreshReleases} onStats={setRevisionStats} />
        )}
      </div>

      {modal?.type === "detail" && (
        <ReleaseDetailModal
          uploadId={Number(modal.release.id)}
          privateLink={privateLinks.byRelease.get(Number(modal.release.id))}
          onCreatePrivateLink={privateLinks.create}
          onUpdatePrivateLink={privateLinks.update}
          cover={modal.release.cover}
          fallbackTitle={modal.release.title}
          fallbackArtist={modal.release.artist}
          onClose={closeModal}
          onRequestEdit={(track) => setModal({ type: "edit", release: modal.release, track })}
          onRequestTakedown={() => setModal({ type: "takedown", release: modal.release })}
        />
      )}

      {modal?.type === "edit" && (
        <UploadModal
          isOpen
          // The track's own row when one was chosen; otherwise the release's.
          editReleaseId={modal.track ? modal.track.id : Number(modal.release.id)}
          editTrackTitle={modal.track?.title}
          onClose={closeModal}
          onRevisionSubmitted={refreshReleases}
        />
      )}
      {modal?.type === "takedown" && (
        <TakedownModal release={modal.release} onClose={closeModal}
          onSubmit={(reason) => submitTakedown(Number(modal.release.id), { reason }, () => setModal({ type: "takedown-success" }))}
          isLoading={takedownLoading} />
      )}
      {modal?.type === "edit-success" && (
        <SuccessModal isOpen onClose={closeModal} title={t("editSubmitted.title")} description={t("editSubmitted.text")} ctaLabel={t("done")} onCta={closeModal} />
      )}
      {modal?.type === "takedown-success" && (
        <SuccessModal isOpen onClose={closeModal} title={t("takedownSubmitted.title")} description={t("takedownSubmitted.text")} ctaLabel={t("done")} onCta={() => { closeModal(); refreshReleases(); }} />
      )}

      {draftToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div
            aria-hidden
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => { setDraftToDelete(null); setDraftDeleteError(null); }}
          />

          <div className="relative z-10 w-full max-w-[420px] rounded-2xl bg-[#1A0808] border border-white/[0.07] p-6">
            <p className="font-heading text-white uppercase text-sm tracking-wide mb-2">
              {t("deleteDraft.title")}
            </p>

            <p className="font-body text-white/50 text-xs leading-relaxed mb-4">
              {t.rich("deleteDraft.text", { title: draftToDelete.title, b: (c) => <span className="text-white/80">{c}</span> })}
            </p>

            {draftDeleteError && (
              <p className="font-body text-[#ff6b6b] text-xs mb-4">{draftDeleteError}</p>
            )}

            <div className="flex gap-2">
              <button
                onClick={() => { setDraftToDelete(null); setDraftDeleteError(null); }}
                disabled={deletingDraft}
                className="flex-1 font-body text-white text-xs border border-white/20 rounded-full py-2.5 hover:border-white/40 transition-colors min-h-[44px] disabled:opacity-40"
              >
                {t("deleteDraft.keep")}
              </button>
              <button
                onClick={async () => {
                  setDeletingDraft(true);
                  const error = await removeDraft(draftToDelete.id);
                  setDeletingDraft(false);

                  if (error) {
                    setDraftDeleteError(error);
                    return;
                  }

                  setDraftToDelete(null);
                }}
                disabled={deletingDraft}
                className="flex-1 font-body text-white text-xs bg-[#C30100] rounded-full py-2.5 hover:bg-[#a80000] transition-colors min-h-[44px] disabled:opacity-40"
              >
                {deletingDraft ? t("deleteDraft.deleting") : t("deleteDraft.confirm")}
              </button>
            </div>
          </div>
        </div>
      )}

      <UploadModal
        isOpen={continueDraftId !== undefined}
        draftId={continueDraftId}
        onClose={() => { setContinueDraftId(undefined); refreshReleases(); refreshDrafts(); }}
      />
    </DashboardLayout>
  );
}

function SearchIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-white/30 shrink-0"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>; }
function MusicNoteIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>; }
function LiveIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>; }
function PendingIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>; }
function TrackIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/></svg>; }
function CheckCircleIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>; }
function ChevronIcon() { return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>; }