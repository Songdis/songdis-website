"use client";

import { useState, useRef, useEffect } from "react";
import { useBilling } from "@/lib/hooks/useBilling";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { UploadState, AdditionalArtist, StepFieldErrors } from "../UploadModal";
import { StepHeader, StepProgress, StepActions } from "../UploadModal";
import { getProfile } from "@/lib/api/auth";
import { getLabelPermission, uploadArtwork, fitArtworkToSpec } from "@/lib/api/music";
import type { UploadProgress } from "@/lib/api/music";
import ArtistProfileModal from "@/components/dashboard/settings/ArtistProfileModal";
import type { ArtistProfile } from "@/components/dashboard/settings/ArtistProfileModal";

/** P line / C line years: next year back to 1950, so older catalogue can be dated correctly. */
const RIGHTS_YEARS = Array.from({ length: new Date().getFullYear() + 1 - 1950 + 1 }, (_, i) => String(new Date().getFullYear() + 1 - i));


function ArtworkGenerator({
  onClose,
}: {
  onClose: () => void;
}) {
  const t = useTranslations("dashboard.upload.details");
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4" onClick={onClose}>
      <div
        className="relative w-full max-w-[860px] rounded-2xl bg-[#1A0808] border border-white/[0.07] p-5 sm:p-8 overflow-y-auto max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-5 right-5 text-white/40 hover:text-white transition-colors">
          <CloseIcon />
        </button>

        <StepHeader title={t("aiArtTitle")} subtitle={t("aiArtSubtitle")} />

        <div className="flex flex-col items-center justify-center py-12 gap-4">
          <div className="w-16 h-16 rounded-full bg-yellow-500/10 flex items-center justify-center">
            <SparkleIcon />
          </div>
          <p className="font-heading text-white uppercase text-sm tracking-wide">{t("comingBack")}</p>
          <p className="font-body text-white/50 text-sm text-center max-w-md">
            {t("comingBackText")}
          </p>
          <button
            onClick={onClose}
            className="mt-2 font-heading text-white uppercase text-xs tracking-widest rounded-full border border-white/20 hover:border-white/40 px-8 py-3 transition-all"
          >
            {t("gotIt")}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="font-body text-white/70 text-xs">{label}</label>
      {children}
      {hint && <p className="font-body text-white/30 text-[11px] leading-relaxed">{hint}</p>}
    </div>
  );
}


type SelectOption = string | { value: string; label: string };

function DashSelect({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: SelectOption[] }) {
  const normalised = options.map((o) =>
    typeof o === "string" ? { value: o, label: o } : o
  );

  return (
    <div className="relative">
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm outline-none focus:border-[#C30100] transition-colors pr-8">
        {normalised.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <ChevronIcon />
    </div>
  );
}

interface Props {
  state: UploadState;
  update: (patch: Partial<UploadState>) => void;
  onBack: () => void;
  onContinue: () => void;
  onSaveDraft?: () => void;
  fieldErrors?: StepFieldErrors;
  clearFieldError?: (key: string) => void;
  isEditing?: boolean;
}

export default function ReleaseDetails({ state, update, onBack, onContinue, onSaveDraft, fieldErrors = {}, clearFieldError, isEditing = false }: Props) {
  const { can } = useBilling(0);
  // Growth is identified by playlist_pitching, the same marker the pitch portal uses.
  const canCustomiseRights = can("playlist_pitching");
  const t = useTranslations("dashboard.upload.details");
  const [artworkGen, setArtworkGen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [profiles, setProfiles] = useState<ArtistProfile[]>([]);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [canEditLabel, setCanEditLabel] = useState(false);
  const [uploading, setUploading] = useState(false);


  const [artworkError, setArtworkError] = useState<string | null>(null);
  const [fixing, setFixing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);

  useEffect(() => {
    getLabelPermission().then((res) => {
      if (res.error || !res.data) return;
      setCanEditLabel(res.data.can_edit_label);
    });
  }, []);

  useEffect(() => {
    getProfile().then((res) => {
      if (res.error || !res.data) return;
      const raw = res.data as unknown as Record<string, unknown>;
      const list = Array.isArray(raw.profiles)
        ? raw.profiles
        : Array.isArray(res.data)
          ? res.data
            : Array.isArray(raw.data)
              ? raw.data
              : [];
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

      if (!state.primaryArtist && mapped.length > 0) {
        const name = mapped[0].stageName || mapped[0].fullName;
        if (name) update({ primaryArtist: name });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePrimaryArtistChange = (value: string) => {
    if (value === "__add_new__") {
      setShowProfileModal(true);
    } else {
      update({ primaryArtist: value });
    }
  };

  const handleNewProfileSaved = (profile: ArtistProfile) => {
    setProfiles((prev) => [...prev, profile]);
    update({ primaryArtist: profile.stageName || profile.fullName });
    setShowProfileModal(false);
  };

  const releaseTypeLabel =
    state.releaseType === "single" ? t("uploadSingle") :
    state.releaseType === "album" ? t("uploadAlbum") : t("uploadMixtape");


  const readDimensions = (file: File): Promise<{ w: number; h: number } | null> =>
    new Promise((resolve) => {
      const img = new window.Image();
      const objectUrl = URL.createObjectURL(file);

      const done = (value: { w: number; h: number } | null) => {
        URL.revokeObjectURL(objectUrl);
        resolve(value);
      };

      img.onload = () => done({ w: img.naturalWidth, h: img.naturalHeight });
      img.onerror = () => done(null);
      setTimeout(() => done(null), 15000);

      img.src = objectUrl;
    });

  /**
   * Shrink an oversized cover before uploading it.
   *
   * Design tools export lossless PNGs that routinely pass 50MB, and on a
   * mobile connection that is several minutes of upload for an image the
   * stores only need at 3000x3000. Re-encoding it here turns a 60MB file into
   * a couple of megabytes without changing what anyone sees.
   *
   * Returns the original untouched if anything goes wrong, or if the file is
   * already a sensible size — a failed optimisation must never cost someone
   * their upload.
   */
  const shrinkIfHuge = async (file: File, dims: { w: number; h: number }): Promise<File> => {
    const TOO_BIG = 12 * 1024 * 1024;

    if (file.size <= TOO_BIG) return file;

    // Never go below the 3000px the stores require. Anything larger than
    // 4000 is downscaled; between 3000 and 4000 we keep the pixels and just
    // re-encode, which is where most of the saving comes from anyway.
    const longest = Math.max(dims.w, dims.h);
    const scale = longest > 4000 ? 3000 / Math.min(dims.w, dims.h) : 1;

    const targetW = Math.round(dims.w * scale);
    const targetH = Math.round(dims.h * scale);

    if (Math.min(targetW, targetH) < 3000) return file;

    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;

      const ctx = canvas.getContext("2d");
      if (!ctx) return file;

      ctx.drawImage(bitmap, 0, 0, targetW, targetH);
      bitmap.close?.();

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.92)
      );

      if (!blob || blob.size >= file.size) return file;

      return new File(
        [blob],
        file.name.replace(/\.[^.]+$/, "") + ".jpg",
        { type: "image/jpeg" }
      );
    } catch {
      return file;
    }
  };

  const autoFit = async (file: File, dims: { w: number; h: number } | null) => {
    setFixing(true);
    setUploading(true);
    setUploadProgress(null);
    if (dims) update({ artwork: URL.createObjectURL(file), artworkFile: file });

    try {
      const toSend = dims ? await shrinkIfHuge(file, dims) : file;
      const result = await fitArtworkToSpec(toSend, (p) => setUploadProgress(p));
      update({
        artwork: result.file_url,
        artworkUrl: result.file_url,
        artworkKey: result.s3_key,
        artworkFile: null,
        artworkSizes: null,
      });
    } catch (err) {
      update({ artwork: null, artworkFile: null });
      setArtworkError(err instanceof Error ? err.message : t("artworkFixFailed"));
    } finally {
      setFixing(false);
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;

    setArtworkError(null);

    const isJpeg = file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name);
    const dims = await readDimensions(file);

    if (!isJpeg || !dims || dims.w !== 3000 || dims.h !== 3000) {
      await autoFit(file, dims);
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    update({ artwork: previewUrl, artworkFile: file });
    setUploading(true);
    setUploadProgress(null);

    try {
      const toUpload = await shrinkIfHuge(file, dims);

      const result = await uploadArtwork(toUpload, (p) => setUploadProgress(p));
      update({
        artworkUrl: result.file_url,
        artworkKey: result.s3_key,
        artworkSizes: result.sizes ?? null,
        artworkFile: null,
      });
    } catch (err) {
      console.error("Artwork upload failed:", err);
      update({ artwork: null, artworkFile: null });
      setArtworkError(err instanceof Error ? err.message : t("artworkUploadFailed"));
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  return (
    <>
      <div className="p-4 sm:p-8 max-h-[90vh] overflow-y-auto">
        <StepHeader title={releaseTypeLabel} subtitle={t("subtitle")} />
        <StepProgress current={1} />

        <button
          onClick={() => setArtworkGen(true)}
          className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] py-4 mb-5 transition-colors"
        >
          <div className="w-8 h-8 rounded-full bg-yellow-500/20 flex items-center justify-center shrink-0">
            <AyoIcon />
          </div>
          <span className="font-body text-[#C30100] text-sm">{t("generateArt")}</span>
        </button>

        {/* Artwork upload */}
        {state.artwork ? (
          <div className="relative w-40 h-40 mx-auto mb-6 rounded-xl overflow-hidden group cursor-pointer" onClick={() => !uploading && fileRef.current?.click()}>
            <Image src={state.artwork} alt={t("artwork")} fill className="object-cover" unoptimized />
            {uploading && (
              <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-2">
                <svg className="animate-spin" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#C30100" strokeWidth="2">
                  <path d="M21 12a9 9 0 11-6.219-8.56"/>
                </svg>
                {fixing && (!uploadProgress || uploadProgress.percentage >= 100) && (
                  <p className="font-body text-white text-[11px] text-center px-2 leading-snug">{t("fixing")}</p>
                )}
                {uploadProgress && uploadProgress.percentage < 100 && (
                  <div className="w-24">
                    <p className="font-body text-white text-xs text-center mb-1">{uploadProgress.percentage}%</p>
                    <div className="h-1 bg-white/20 rounded-full overflow-hidden">
                      <div className="h-full bg-[#C30100] rounded-full transition-all duration-300" style={{ width: `${uploadProgress.percentage}%` }} />
                    </div>
                  </div>
                )}
              </div>
            )}
            {!uploading && (
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <p className="font-body text-white text-xs">{t("change")}</p>
              </div>
            )}
          </div>
        ) : (
          <button onClick={() => fileRef.current?.click()} disabled={uploading}
            className="w-full border-2 border-dashed border-[#C30100]/40 rounded-xl py-10 flex flex-col items-center gap-2 hover:border-[#C30100]/70 transition-colors mb-5">
            <UploadIcon />
            <p className="font-body text-white/50 text-sm">{uploading ? (fixing ? t("fixing") : t("uploading")) : t("clickToUpload")}</p>
            <p className="font-body text-white/25 text-xs">{t("uploadHint")}</p>
          </button>
        )}
        <input ref={fileRef} type="file" accept=".jpg,.jpeg,.png,.webp,.heic,.heif,.tif,.tiff,image/*" className="hidden" onChange={handleFileChange} />
        {fieldErrors.artwork && <p className="font-body text-[#C30100] text-xs text-center mb-2">{fieldErrors.artwork}</p>}

        {artworkError && (
          <div className="mb-5 rounded-xl border border-[#C30100]/30 bg-[#C30100]/[0.07] p-4">
            <p className="font-body text-white text-sm font-medium mb-1">{t("artworkRejected")}</p>
            <p className="font-body text-white/55 text-xs leading-relaxed mb-3">{artworkError}</p>
            <button
              onClick={() => { setArtworkError(null); fileRef.current?.click(); }}
              className="font-body text-xs text-white border border-white/20 rounded-full px-4 py-2.5 hover:border-white/40 transition-colors min-h-[40px]"
            >
              {t("chooseAnother")}
            </button>
          </div>
        )}

        {/* Form grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
          <Field label={t("releaseTitle")} hint={t("releaseTitleHint")}>
            <input value={state.releaseTitle} onChange={(e) => { update({ releaseTitle: e.target.value }); clearFieldError?.("releaseTitle"); }}
              placeholder={t("releaseTitlePlaceholder")}
              className={`w-full bg-[#0E0808] border rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none transition-colors ${
                fieldErrors.releaseTitle ? "border-[#C30100]" : "border-white/10 focus:border-[#C30100]"
              }`} />
            {fieldErrors.releaseTitle && <p className="font-body text-[#C30100] text-xs mt-1">{fieldErrors.releaseTitle}</p>}
          </Field>

          <Field label={t("releaseVersion")} hint={t("releaseVersionHint")}>
            <input value={state.releaseVersion} onChange={(e) => update({ releaseVersion: e.target.value })}
              placeholder={t("releaseVersionPlaceholder")}
              className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors" />
          </Field>

          <Field label={t("primaryArtist")} hint={t("primaryArtistHint")}>
            <div className="relative">
              <select
                value={state.primaryArtist}
                onChange={(e) => handlePrimaryArtistChange(e.target.value)}
                className="w-full appearance-none bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm outline-none focus:border-[#C30100] transition-colors pr-8"
              >
                {profiles.length === 0 && (
                  <option value="">{t("noProfiles")}</option>
                )}
                {profiles.map((p) => (
                  <option key={p.id} value={p.stageName || p.fullName}>
                    {p.stageName || p.fullName}
                    {p.fullName && p.stageName ? ` (${p.fullName})` : ""}
                  </option>
                ))}
                <option value="__add_new__">{t("addAnotherArtist")}</option>
              </select>
              <ChevronIcon />
            </div>
          </Field>

          {/* Additional Artists */}
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-2">
              <label className="font-body text-white/70 text-xs">{t("additionalArtists")}</label>
              <button type="button" onClick={() => {
                const newArtist: AdditionalArtist = {
                  id: `artist_${Date.now()}_${Math.random()}`,
                  name: "",
                  artistId: "",
                  role: "featuring",
                };
                update({ additionalArtists: [...state.additionalArtists, newArtist] });
              }} className="font-body text-[#C30100] text-xs hover:text-[#C30100]/80 transition-colors flex items-center gap-1">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                {t("addArtist")}
              </button>
            </div>
            {state.additionalArtists.length > 0 && (
              <div className="space-y-2">
                {state.additionalArtists.map((artist) => (
                  <div key={artist.id} className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1 min-w-0">
                      <ArtistNameInput
                        profiles={profiles}
                        value={artist.name}
                        onChange={(name, artistId) => {
                          update({
                            additionalArtists: state.additionalArtists.map((a) =>
                              a.id === artist.id ? { ...a, name, artistId: artistId || a.artistId } : a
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
          </div>

          <Field label={t("label")} hint={canEditLabel ? t("labelHint") : t("labelLockedHint")}>
            <div className="relative">
              <input
                value={canEditLabel ? state.label : "SongDis Ltd"}
                onChange={(e) => canEditLabel && update({ label: e.target.value })}
                placeholder={t("labelPlaceholder")}
                disabled={!canEditLabel}
                className={`w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-sm outline-none focus:border-[#C30100] transition-colors ${
                  canEditLabel
                    ? "text-white placeholder:text-white/25"
                    : "text-white/50 cursor-not-allowed pr-32"
                }`}
              />
              {!canEditLabel && (
                <Link
                  href="/dashboard/settings?tab=subscription"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-amber-400 hover:text-amber-300 hover:underline whitespace-nowrap"
                >
                  {t("upgradeGrowth")}
                </Link>
              )}
            </div>
          </Field>

          <Field label={t("metaLanguage")} hint={t("metaLanguageHint")}>
            <DashSelect value={state.metaLanguage} onChange={(v) => update({ metaLanguage: v })}
              options={["English", "French", "Spanish", "Yoruba", "Igbo", "Hausa"].map((v) => ({ value: v, label: t(`metaLanguages.${v}`) }))} />
          </Field>

          <Field
            label={isEditing ? t("upc") : t("upcOptional")}
            hint={isEditing
              ? t("upcLockedHint")
              : t("upcHint")}
          >
            <input
              value={state.upcCode}
              onChange={(e) => update({ upcCode: e.target.value })}
              readOnly={isEditing}
              disabled={isEditing}
              placeholder={isEditing ? t("upcNotAssigned") : t("upcAuto")}
              className={[
                "w-full border rounded-lg px-4 py-3 font-body text-sm outline-none transition-colors",
                isEditing
                  ? "bg-[#0A0606] border-white/[0.06] text-white/40 cursor-not-allowed"
                  : "bg-[#0E0808] border-white/10 text-white placeholder:text-white/25 focus:border-[#C30100]",
              ].join(" ")}
            />
          </Field>

          <Field label={t("cLine")} hint={t("cLineHint")}>
            <DashSelect value={state.cLine} onChange={(v) => update({ cLine: v })} options={RIGHTS_YEARS} />
            {canCustomiseRights && (
              <input
                value={state.cLineOwner}
                onChange={(e) => update({ cLineOwner: e.target.value.slice(0, 200) })}
                placeholder={state.primaryArtist || t("rightsOwner")}
                className="w-full mt-2 bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors"
              />
            )}
          </Field>

          <Field label={t("pLine")} hint={t("pLineHint")}>
            <DashSelect value={state.pLine} onChange={(v) => update({ pLine: v })} options={RIGHTS_YEARS} />
            {canCustomiseRights && (
              <input
                value={state.pLineOwner}
                onChange={(e) => update({ pLineOwner: e.target.value.slice(0, 200) })}
                placeholder={state.primaryArtist || t("rightsOwner")}
                className="w-full mt-2 bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors"
              />
            )}
          </Field>

          <Field label={t("releaseType")} hint={t("releaseTypeHint")}>
            <input
              value={state.releaseType === "single" ? t("typeSingle") : state.noOfTracks >= 7 ? t("typeAlbum") : state.noOfTracks >= 4 ? t("typeEp") : t("typeAlbumEp")}
              disabled
              className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white/50 text-sm outline-none cursor-not-allowed" />
          </Field>

          <Field label={t("trackCount")} hint={state.releaseType === "single" ? t("trackCountSingleHint") : t("trackCountHint")}>
            <input type="number" min={state.releaseType === "single" ? 1 : 2} max={50} value={state.noOfTracks}
              disabled={state.releaseType === "single"}
              onChange={(e) => update({ noOfTracks: Math.max(state.releaseType === "single" ? 1 : 2, parseInt(e.target.value) || 1) })}
              className={["w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm outline-none focus:border-[#C30100] transition-colors",
                state.releaseType === "single" ? "text-white/50 cursor-not-allowed" : ""].join(" ")} />
          </Field>

          <Field label={t("explicit")} hint={t("explicitHint")}>
            <DashSelect value={state.explicitContent} onChange={(v) => update({ explicitContent: v })} options={["Yes", "No", "Clean"].map((v) => ({ value: v, label: t(`explicitOptions.${v}`) }))} />
          </Field>

          <Field label={t("coverAi")} hint={t("coverAiHint")}>
            <DashSelect
              value={state.coverArtAiUse}
              onChange={(v) => update({ coverArtAiUse: v })}
              options={[
                { value: "None", label: t("coverAiOptions.None") },
                { value: "Some", label: t("coverAiOptions.Some") },
                { value: "All",  label: t("coverAiOptions.All") },
              ]}
            />
          </Field>
        </div>

        <div className="mt-8">
          <StepActions onBack={onBack} onSaveDraft={onSaveDraft} onContinue={onContinue} />
        </div>
      </div>

      {artworkGen && (
        <ArtworkGenerator
          onClose={() => setArtworkGen(false)}
        />
      )}

      {showProfileModal && (
        <ArtistProfileModal
          profile={null}
          onClose={() => setShowProfileModal(false)}
          onSave={handleNewProfileSaved}
        />
      )}
    </>
  );
}

function ArtistNameInput({ profiles, value, onChange }: { profiles: ArtistProfile[]; value: string; onChange: (name: string, artistId?: string) => void }) {
  const [open, setOpen] = useState(false);
  // A resumed draft can carry null here (the API stores "" as null); null.toLowerCase()
  // crashed the whole page.
  const [search, setSearch] = useState(value ?? "");
  const t = useTranslations("dashboard.upload.details");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => { setSearch(value ?? ""); }, [value]);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const filtered = profiles.filter((p) => {
    const name = p.stageName || p.fullName;
    return (name ?? "").toLowerCase().includes((search ?? "").toLowerCase());
  });

  return (
    <div ref={ref} className="relative">
      <input
        type="text"
        value={search}
        onChange={(e) => { setSearch(e.target.value); onChange(e.target.value); }}
        onFocus={() => setOpen(true)}
        placeholder={t("artistSearchPlaceholder")}
        className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-2.5 font-body text-white text-xs placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors"
      />
      {open && filtered.length > 0 && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-[#1A0808] border border-white/[0.07] rounded-lg shadow-xl max-h-40 overflow-y-auto">
          {filtered.map((p) => {
            const name = p.stageName || p.fullName;
            return (
              <button
                key={p.id}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); onChange(name, p.id); setSearch(name); setOpen(false); }}
                className="w-full text-left px-4 py-2 font-body text-white text-xs hover:bg-white/[0.05] transition-colors"
              >
                {name}
                {p.fullName && p.stageName ? <span className="text-white/30 ml-1">({p.fullName})</span> : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function UploadIcon() { return <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#C30100" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>; }
function AyoIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="#C30100"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>; }
function ChevronIcon() { return <svg className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-white/30" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>; }
function CloseIcon() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>; }
function SparkleIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z"/></svg>; }