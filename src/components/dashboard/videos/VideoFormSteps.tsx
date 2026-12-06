"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import type { Release } from "@/lib/api/music";
import {
  AI_OPTIONS,
  GENERATE_SENTINEL,
  PLATFORMS,
  TRAVEL_CITIES,
  VIDEO_TYPES,
  earliestGoLive,
  type VideoFormData,
} from "./videoForm";
import {
  CheckRow,
  ChoiceRow,
  CodeField,
  Field,
  PillGroup,
  SectionHead,
  TextAreaField,
  TextField,
  YesNo,
} from "./VideoFormFields";

interface StepProps {
  step: number;
  form: VideoFormData;
  update: (patch: Partial<VideoFormData>) => void;
  releases: Release[];
  loadingReleases: boolean;
  releasesTruncated?: boolean;
  thumbRef: React.RefObject<HTMLInputElement | null>;
}

function detectProvider(url: string): string | null {
  if (url.includes("drive.google.com")) return "Google Drive";
  if (url.includes("wetransfer.com")) return "WeTransfer";
  if (url.includes("dropbox.com")) return "Dropbox";
  return null;
}

/**
 * What picking a release fills in for the artist.
 *
 * Every one of these is already on the audio release, and the form says the video metadata
 * must match the audio release "where applicable" — so re-typing it is not just tedious, it
 * is the most likely way for the two to disagree. Only blank fields are touched, so an artist
 * who has already answered something never has it overwritten underneath them.
 */
function prefillFromRelease(release: Release, form: VideoFormData): Partial<VideoFormData> {
  const keepExisting = (current: string, incoming?: string) =>
    current.trim() !== "" ? current : (incoming ?? "").trim();

  // A single's ISRC is on its one track; an album has many and none of them is "the" one.
  const singleIsrc =
    release.tracks?.length === 1 ? (release.tracks[0]?.isrc_code ?? "") : "";

  // C-line and P-line are conventionally "2024 Some Label", so the year is already in there.
  const yearIn = (line?: string) => line?.match(/\b(?:19|20)\d{2}\b/)?.[0] ?? "";

  return {
    video_title: keepExisting(form.video_title, release.track_title ?? release.release_title),
    primary_artists: keepExisting(form.primary_artists, release.primary_artist),
    primary_genre: keepExisting(form.primary_genre, release.primary_genre),
    video_language: keepExisting(form.video_language, release.metadata_language),
    label_name: keepExisting(form.label_name, release.label),
    copyright_text: keepExisting(form.copyright_text, release.c_line),
    publishing_text: keepExisting(form.publishing_text, release.p_line),
    copyright_year: keepExisting(form.copyright_year, yearIn(release.c_line)),
    publishing_year: keepExisting(form.publishing_year, yearIn(release.p_line)),
    audio_isrc: keepExisting(form.audio_isrc, singleIsrc),
    // It is a Songdis release by definition, which is also what makes Spotify possible.
    audio_through_songdis: form.audio_through_songdis ?? true,
  };
}

export default function VideoFormSteps({
  step,
  form,
  update,
  releases,
  loadingReleases,
  releasesTruncated,
  thumbRef,
}: StepProps) {
  const t = useTranslations("dashboard.videos.form");
  const locale = useLocale();
  const [releaseQuery, setReleaseQuery] = useState("");

  /** Title, artist or release name — whichever the artist happens to remember. */
  const visibleReleases = useMemo(() => {
    const needle = releaseQuery.trim().toLowerCase();
    if (!needle) return releases;

    return releases.filter((r) =>
      [r.track_title, r.release_title, r.primary_artist].some((f) =>
        (f ?? "").toLowerCase().includes(needle),
      ),
    );
  }, [releases, releaseQuery]);

  const toggle = (key: "platforms" | "travel_cities", id: string) => {
    const current = form[key];
    update({
      [key]: current.includes(id) ? current.filter((v) => v !== id) : [...current, id],
    } as Partial<VideoFormData>);
  };

  const wantsSpotify = form.platforms.includes("spotify");
  const wantsVevo = form.platforms.includes("vevo-youtube");

  // ---- 1. Artist & account information ----
  if (step === 1) {
    return (
      <div className="flex flex-col gap-5">
        <SectionHead
          index={1}
          title={t("s1.title")}
          note={t("s1.note")}
        />

        <div className="bg-[#1A0808] border border-white/[0.07] rounded-xl p-4 flex flex-col gap-3">
          <CheckRow
            checked={form.age_confirmed}
            onChange={() => update({ age_confirmed: !form.age_confirmed })}
            label={t("s1.age")}
          />
          <CheckRow
            checked={form.agreement_accepted}
            onChange={() => update({ agreement_accepted: !form.agreement_accepted })}
            label={t("s1.agreement")}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TextField label={t("s1.firstName")} required value={form.legal_first_name} onChange={(v) => update({ legal_first_name: v })} />
          <TextField label={t("s1.lastName")} required value={form.legal_last_name} onChange={(v) => update({ legal_last_name: v })} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TextField label={t("s1.primaryEmail")} required type="email" inputMode="email" value={form.primary_email} onChange={(v) => update({ primary_email: v })} />
          <TextField label={t("s1.additionalEmail")} type="email" inputMode="email" value={form.additional_email} onChange={(v) => update({ additional_email: v })} />
        </div>

        <TextField label={t("s1.accountName")} required value={form.account_name} onChange={(v) => update({ account_name: v })} />
        <TextField
          label={t("s1.labelName")}
          required
          hint={t("s1.labelHint")}
          value={form.label_name}
          onChange={(v) => update({ label_name: v })}
        />
        <TextField
          label={t("s1.location")}
          required
          placeholder={t("s1.locationPlaceholder")}
          value={form.artist_location}
          onChange={(v) => update({ artist_location: v })}
        />
      </div>
    );
  }

  // ---- 2. Artist profile & social links ----
  if (step === 2) {
    const socials: { key: keyof VideoFormData; label: string; placeholder: string }[] = [
      { key: "social_spotify", label: "Spotify", placeholder: "https://open.spotify.com/artist/..." },
      { key: "social_soundcloud", label: "SoundCloud", placeholder: "https://soundcloud.com/..." },
      { key: "social_facebook", label: "Facebook", placeholder: "https://facebook.com/..." },
      { key: "social_instagram", label: "Instagram", placeholder: "https://instagram.com/..." },
      { key: "social_tiktok", label: "TikTok", placeholder: "https://tiktok.com/@..." },
      { key: "social_x", label: "X / Twitter", placeholder: "https://x.com/..." },
      { key: "social_youtube", label: "YouTube", placeholder: "https://youtube.com/@..." },
      { key: "artist_website", label: t("s2.website"), placeholder: "https://..." },
    ];

    return (
      <div className="flex flex-col gap-5">
        <SectionHead
          index={2}
          title={t("s2.title")}
          note={t("s2.note")}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {socials.map((s) => (
            <TextField
              key={s.key}
              label={s.label}
              type="url"
              inputMode="url"
              placeholder={s.placeholder}
              value={form[s.key] as string}
              onChange={(v) => update({ [s.key]: v } as Partial<VideoFormData>)}
            />
          ))}
        </div>
        <p className="font-body text-white/25 text-[11px]">
          {t("s2.optional")}
        </p>
      </div>
    );
  }

  // ---- 3. Video information ----
  if (step === 3) {
    return (
      <div className="flex flex-col gap-5">
        <SectionHead index={3} title={t("s3.title")} />

        {/* The release picker lives here because everything it fills in is on this screen
            and the next: title, artists, genre, language, credits and the audio ISRC. */}
        <Field
          label={t("s3.release")}
          hint={t("s3.releaseHint")}
        >
          {loadingReleases ? (
            <p className="font-body text-white/30 text-xs py-3">{t("s3.loadingReleases")}</p>
          ) : releases.length === 0 ? (
            <p className="font-body text-white/30 text-xs py-3">
              {t("s3.noReleases")}
            </p>
          ) : (
            <>
              {releases.length > 6 && (
                <input
                  value={releaseQuery}
                  onChange={(e) => setReleaseQuery(e.target.value)}
                  placeholder={t("s3.searchReleases", { count: releases.length })}
                  className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors mb-2"
                />
              )}
              <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
                {visibleReleases.map((r) => {
                  const on = form.linkedSong?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() =>
                        update({ linkedSong: r, ...prefillFromRelease(r, form) })
                      }
                      className={[
                        "flex items-center gap-3 p-2.5 rounded-lg border text-start transition-all",
                        on ? "border-[#C30100] bg-[#C30100]/10" : "border-white/[0.07] hover:border-white/20",
                      ].join(" ")}
                    >
                      {r.album_art_url ? (
                        <Image
                          src={r.album_art_url}
                          alt=""
                          width={40}
                          height={40}
                          className="w-10 h-10 rounded object-cover shrink-0"
                          unoptimized
                        />
                      ) : (
                        <div className="w-10 h-10 rounded bg-white/5 shrink-0" />
                      )}
                      <span className="min-w-0">
                        <span className="block font-body text-white text-xs truncate">
                          {r.track_title || r.release_title}
                        </span>
                        <span className="block font-body text-white/35 text-[11px] truncate">
                          {r.primary_artist}
                        </span>
                      </span>
                    </button>
                  );
                })}
                {visibleReleases.length === 0 && (
                  <p className="font-body text-white/30 text-xs py-2">
                    {t("s3.noMatch", { query: releaseQuery })}
                  </p>
                )}
              </div>
              {releasesTruncated && (
                <p className="font-body text-amber-400/60 text-[11px] mt-1.5">
                  {t("s3.truncated")}
                </p>
              )}
            </>
          )}
        </Field>

        <TextField
          label={t("s3.videoTitle")}
          required
          hint={t("s3.videoTitleHint")}
          value={form.video_title}
          onChange={(v) => update({ video_title: v })}
        />

        <Field label={t("s3.videoType")} required>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {VIDEO_TYPES.map((vt) => (
              <button
                key={vt.id}
                type="button"
                onClick={() => update({ video_type: vt.id })}
                className={[
                  "p-3 rounded-lg border text-start transition-all",
                  form.video_type === vt.id
                    ? "border-[#C30100] bg-[#C30100]/10"
                    : "border-white/10 hover:border-white/25",
                ].join(" ")}
              >
                <p className={["font-heading text-xs", form.video_type === vt.id ? "text-[#C30100]" : "text-white/70"].join(" ")}>
                  {t(`types.${vt.id}.name`)}
                </p>
                <p className="font-body text-white/30 text-[10px] mt-0.5 leading-snug">{t(`types.${vt.id}.description`)}</p>
              </button>
            ))}
          </div>
          {/* Said here, where the type is chosen, rather than only on the delivery step —
              by then the artist has to come back and change this to fix it. */}
          {wantsSpotify && form.video_type !== "official-video" && (
            <p className="font-body text-amber-400/80 text-[11px] mt-2 leading-relaxed">
              {t("s3.spotifyWarning")}
            </p>
          )}
        </Field>

        <TextField
          label={t("s3.primaryArtists")}
          required
          hint={t("s3.primaryArtistsHint")}
          value={form.primary_artists}
          onChange={(v) => update({ primary_artists: v })}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TextField label={t("s3.featured")} value={form.featured_artists} onChange={(v) => update({ featured_artists: v })} />
          <TextField label={t("s3.remixers")} value={form.remixers} onChange={(v) => update({ remixers: v })} />
        </div>

        <TextAreaField
          label={t("s3.writers")}
          required
          rows={3}
          hint={t("s3.writersHint")}
          value={form.writers}
          onChange={(v) => update({ writers: v })}
        />
        <TextAreaField
          label={t("s3.production")}
          required
          rows={3}
          hint={t("s3.productionHint")}
          value={form.production_credits}
          onChange={(v) => update({ production_credits: v })}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TextField label={t("s3.language")} required value={form.video_language} onChange={(v) => update({ video_language: v })} />
          <TextField label={t("s3.genre")} required value={form.primary_genre} onChange={(v) => update({ primary_genre: v })} />
        </div>
      </div>
    );
  }

  // ---- 4. Video identifiers & audio information ----
  if (step === 4) {
    const isrcIsNA = form.audio_isrc.trim().toUpperCase() === "N/A";

    return (
      <div className="flex flex-col gap-5">
        <SectionHead index={4} title={t("s4.title")} />

        <CodeField
          label={t("s4.upc")}
          required
          value={form.video_upc}
          onChange={(v) => update({ video_upc: v })}
          sentinel={GENERATE_SENTINEL}
          sentinelLabel={t("s4.generate")}
          placeholder={t("s4.upcPlaceholder")}
        />
        <CodeField
          label={t("s4.isrc")}
          required
          value={form.video_isrc}
          onChange={(v) => update({ video_isrc: v })}
          sentinel={GENERATE_SENTINEL}
          sentinelLabel={t("s4.generate")}
          placeholder={t("s4.isrcPlaceholder")}
        />

        <Field
          label={t("s4.audioIsrc")}
          required
          hint={t("s4.audioIsrcHint")}
        >
          <input
            value={isrcIsNA ? "" : form.audio_isrc}
            disabled={isrcIsNA}
            onChange={(e) => update({ audio_isrc: e.target.value })}
            placeholder={isrcIsNA ? "N/A" : t("s4.isrcPlaceholder")}
            className={
              "w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors" +
              (isrcIsNA ? " opacity-40" : "")
            }
          />
          <button
            type="button"
            onClick={() => update({ audio_isrc: isrcIsNA ? "" : "N/A" })}
            className="font-body text-[#C30100] text-[11px] hover:underline mt-1.5"
          >
            {isrcIsNA ? t("s4.haveIsrc") : t("s4.markNA")}
          </button>
          {isrcIsNA && wantsSpotify && (
            <p className="font-body text-amber-400/80 text-[11px] mt-1.5 leading-relaxed">
              {t("s4.spotifyNeedsIsrc")}
            </p>
          )}
        </Field>

        <YesNo
          label={t("s4.throughSongdis")}
          required
          value={form.audio_through_songdis}
          onChange={(v) => update({ audio_through_songdis: v })}
        />
        <YesNo
          label={t("s4.explicit")}
          required
          value={form.explicit_content}
          onChange={(v) => update({ explicit_content: v })}
        />
        <YesNo
          label={t("s4.alreadyReleased")}
          required
          value={form.already_released}
          onChange={(v) => update({ already_released: v })}
        />
        {form.already_released === true && (
          <TextField
            label={t("s4.originalDate")}
            required
            type="date"
            value={form.original_release_date}
            onChange={(v) => update({ original_release_date: v })}
          />
        )}

        <TextField
          label={t("s4.thumbnail")}
          required
          hint={t("s4.thumbnailHint")}
          placeholder={t("s4.thumbnailPlaceholder")}
          value={form.thumbnail_timestamp}
          onChange={(v) => update({ thumbnail_timestamp: v })}
        />

        {/*
          The video file and a cover image are not on the paper form, which is metadata only.
          They are asked for here because nothing can be delivered without them.
        */}
        <div className="border-t border-white/[0.07] pt-5 flex flex-col gap-4">
          <p className="font-heading text-white/70 uppercase text-[11px] tracking-widest">
            {t("s4.yourFile")}
          </p>

          <Field label={t("s4.fileLink")} required hint={t("s4.fileLinkHint")}>
            <input
              value={form.video_file_link}
              onChange={(e) => update({ video_file_link: e.target.value })}
              placeholder="https://drive.google.com/..."
              className="w-full bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-body text-white text-sm placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors"
            />
            {detectProvider(form.video_file_link) && (
              <p className="font-body text-green-400/70 text-[11px] mt-1">
                {t("s4.linkDetected", { provider: detectProvider(form.video_file_link) ?? "" })}
              </p>
            )}
          </Field>

          <Field label={t("s4.cover")} required hint={t("s4.coverHint")}>
            <input
              ref={thumbRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) update({ thumbnailFile: f, thumbnailUploaded: true });
              }}
            />
            <button
              type="button"
              onClick={() => thumbRef.current?.click()}
              className={[
                "w-full border-2 border-dashed rounded-xl py-7 flex flex-col items-center gap-2 transition-colors",
                form.thumbnailUploaded
                  ? "border-green-500/40 bg-green-500/5"
                  : "border-white/10 hover:border-white/25",
              ].join(" ")}
            >
              {form.thumbnailUploaded ? (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <p className="font-body text-green-400 text-xs">
                    {form.thumbnailFile ? form.thumbnailFile.name : t("s4.usingCover")}
                  </p>
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-white/30">
                    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  <p className="font-body text-white/40 text-xs">{t("s4.clickToUpload")}</p>
                </>
              )}
            </button>
            {form.linkedSong?.album_art_url && !form.thumbnailFile && (
              <button
                type="button"
                onClick={() => update({ thumbnailUploaded: true, thumbnailFile: null })}
                className="font-body text-[#C30100] text-xs hover:underline mt-1"
              >
                {t("s4.useCover")}
              </button>
            )}
          </Field>
        </div>
      </div>
    );
  }

  // ---- 5. AI content disclosure ----
  if (step === 5) {
    return (
      <div className="flex flex-col gap-5">
        <SectionHead
          index={5}
          title={t("s5.title")}
          note={t("s5.note")}
        />
        <ChoiceRow
          label={t("s5.images")}
          required
          options={AI_OPTIONS.map((o) => ({ id: o.id, name: t(`ai.${o.id}`) }))}
          value={form.ai_images as "" | "none" | "some" | "all"}
          onChange={(v) => update({ ai_images: v })}
        />
        <ChoiceRow
          label={t("s5.audio")}
          required
          options={AI_OPTIONS.map((o) => ({ id: o.id, name: t(`ai.${o.id}`) }))}
          value={form.ai_audio as "" | "none" | "some" | "all"}
          onChange={(v) => update({ ai_audio: v })}
        />
      </div>
    );
  }

  // ---- 6. Video credits ----
  if (step === 6) {
    return (
      <div className="flex flex-col gap-5">
        <SectionHead index={6} title={t("s6.title")} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TextField label={t("s6.director")} value={form.director} onChange={(v) => update({ director: v })} />
          <TextField label={t("s6.producer")} value={form.producer} onChange={(v) => update({ producer: v })} />
          <TextField label={t("s6.editor")} value={form.editor} onChange={(v) => update({ editor: v })} />
          <TextField label={t("s6.composer")} value={form.composer} onChange={(v) => update({ composer: v })} />
        </div>

        <TextAreaField
          label={t("s6.other")}
          rows={3}
          hint={t("s6.otherHint")}
          value={form.other_credits}
          onChange={(v) => update({ other_credits: v })}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <TextField
            label={t("s6.copyrightYear")}
            required
            inputMode="numeric"
            max={4}
            placeholder={String(new Date().getFullYear())}
            value={form.copyright_year}
            onChange={(v) => update({ copyright_year: v.replace(/\D/g, "") })}
          />
          <div className="sm:col-span-2">
            <TextField
              label={t("s6.copyrightText")}
              required
              hint={t("s6.unsureHint")}
              value={form.copyright_text}
              onChange={(v) => update({ copyright_text: v })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <TextField
            label={t("s6.publishingYear")}
            required
            inputMode="numeric"
            max={4}
            placeholder={String(new Date().getFullYear())}
            value={form.publishing_year}
            onChange={(v) => update({ publishing_year: v.replace(/\D/g, "") })}
          />
          <div className="sm:col-span-2">
            <TextField
              label={t("s6.publishingText")}
              required
              hint={t("s6.unsureHint")}
              value={form.publishing_text}
              onChange={(v) => update({ publishing_text: v })}
            />
          </div>
        </div>
      </div>
    );
  }

  // ---- 7. Video promotion & marketing ----
  if (step === 7) {
    const followers = (
      key: "followers_x" | "followers_facebook" | "followers_instagram",
      label: string,
    ) => (
      <TextField
        label={label}
        required
        inputMode="numeric"
        hint={t("s7.wholeNumbers")}
        placeholder="0"
        value={form[key]}
        onChange={(v) => update({ [key]: v.replace(/\D/g, "") } as Partial<VideoFormData>)}
      />
    );

    return (
      <div className="flex flex-col gap-5">
        <SectionHead
          index={7}
          title={t("s7.title")}
          note={t("s7.note")}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {followers("followers_x", t("s7.followersX"))}
          {followers("followers_facebook", t("s7.followersFacebook"))}
          {followers("followers_instagram", t("s7.followersInstagram"))}
        </div>

        <TextAreaField
          label={t("s7.story")}
          required
          rows={4}
          hint={t("s7.storyHint")}
          value={form.story}
          onChange={(v) => update({ story: v })}
        />
        <TextAreaField
          label={t("s7.press")}
          rows={3}
          hint={t("s7.naHint")}
          value={form.confirmed_press}
          onChange={(v) => update({ confirmed_press: v })}
        />
        <TextAreaField
          label={t("s7.brands")}
          rows={2}
          hint={t("s7.naHint")}
          value={form.brand_affiliations}
          onChange={(v) => update({ brand_affiliations: v })}
        />
        <TextAreaField
          label={t("s7.bio")}
          required
          rows={5}
          max={1000}
          value={form.artist_bio}
          onChange={(v) => update({ artist_bio: v })}
        />
        <TextField
          label={t("s7.smartLink")}
          type="url"
          inputMode="url"
          placeholder="https://..."
          value={form.smart_link}
          onChange={(v) => update({ smart_link: v })}
        />

        <YesNo
          label={t("s7.travel")}
          required
          hint={t("s7.travelHint")}
          value={form.travel_planned}
          onChange={(v) => update({ travel_planned: v })}
        />
        {form.travel_planned === true && (
          <>
            <PillGroup
              label={t("s7.cities")}
              required
              options={TRAVEL_CITIES}
              selected={form.travel_cities}
              onToggle={(id) => toggle("travel_cities", id)}
            />
            <TextField
              label={t("s7.dates")}
              required
              placeholder={t("s7.datesPlaceholder")}
              value={form.travel_dates}
              onChange={(v) => update({ travel_dates: v })}
            />
          </>
        )}
      </div>
    );
  }

  // ---- 8. Video release date ----
  if (step === 8) {
    return (
      <div className="flex flex-col gap-5">
        <SectionHead index={8} title={t("s8.title")} />

        <TextField
          label={t("s8.goLive")}
          required
          type="date"
          min={earliestGoLive()}
          value={form.release_date}
          onChange={(v) => update({ release_date: v })}
        />

        <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4">
          <p className="font-body text-white text-sm font-medium mb-1">
            {t("s8.aheadTitle")}
          </p>
          <p className="font-body text-amber-400/70 text-xs leading-relaxed">
            {t("s8.aheadBody", { date: new Date(earliestGoLive()).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }) })}
          </p>
        </div>
      </div>
    );
  }

  // ---- 9. Video platform delivery ----
  if (step === 9) {
    return (
      <div className="flex flex-col gap-5">
        <SectionHead index={9} title={t("s9.title")} />

        <PillGroup
          label={t("s9.sendTo")}
          required
          options={PLATFORMS}
          selected={form.platforms}
          onToggle={(id) => toggle("platforms", id)}
          noteFor={(id) => {
            if (id === "spotify" && form.video_type && form.video_type !== "official-video") {
              return t("s9.spotifyNote");
            }
            if (id === "promo-only") return t("s9.promoNote");
            return null;
          }}
        />

        {wantsSpotify && (
          <div className="bg-[#1A0808] border border-white/[0.07] rounded-xl p-4">
            <CheckRow
              checked={form.spotify_eligibility_confirmed}
              onChange={() =>
                update({ spotify_eligibility_confirmed: !form.spotify_eligibility_confirmed })
              }
              label={t("s9.spotifyConfirm")}
            />
          </div>
        )}

        <TextField
          label={t("s9.apple")}
          required
          type="url"
          inputMode="url"
          hint={t("s9.appleHint")}
          placeholder="https://music.apple.com/..."
          value={form.apple_music_profile_url}
          onChange={(v) => update({ apple_music_profile_url: v })}
        />

        <p className="font-body text-white/25 text-[11px] leading-relaxed">
          {t("s9.footnote")}
        </p>
      </div>
    );
  }

  // ---- 10. Vevo information ----
  if (step === 10) {
    if (!wantsVevo) {
      return (
        <div className="flex flex-col gap-5">
          <SectionHead index={10} title={t("s10.title")} />
          <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-5">
            <p className="font-body text-white text-sm mb-1">{t("s10.nothingTitle")}</p>
            <p className="font-body text-white/40 text-xs leading-relaxed">
              {t("s10.nothingBody")}
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-5">
        <SectionHead index={10} title={t("s10.title")} />

        <TextField
          label={t("s10.channel")}
          required
          max={20}
          hint={t("s10.channelHint")}
          placeholder={t("s10.channelPlaceholder")}
          value={form.vevo_channel_name}
          onChange={(v) => update({ vevo_channel_name: v.replace(/[^A-Za-z0-9 ]/g, "") })}
        />
        <TextField
          label={t("s10.collab")}
          value={form.vevo_collaborator_channel}
          onChange={(v) => update({ vevo_collaborator_channel: v })}
        />
        <ChoiceRow
          label={t("s10.status")}
          required
          options={[
            { id: "new", name: t("s10.statusNew") },
            { id: "active", name: t("s10.statusActive") },
          ]}
          value={form.vevo_channel_status as "" | "new" | "active"}
          onChange={(v) => update({ vevo_channel_status: v })}
        />
        <TextAreaField
          label={t("s10.description")}
          rows={5}
          max={1000}
          value={form.vevo_channel_description}
          onChange={(v) => update({ vevo_channel_description: v })}
        />
      </div>
    );
  }

  // ---- 11. YouTube / Vevo video description ----
  if (step === 11) {
    const hashtags = (form.video_description.match(/#[\p{L}\p{N}_]+/gu) ?? []).length;

    return (
      <div className="flex flex-col gap-5">
        <SectionHead
          index={11}
          title={t("s11.title")}
          note={t("s11.note")}
        />

        <TextAreaField
          label={t("s11.description")}
          required
          rows={9}
          max={5000}
          hint={t("s11.descriptionHint")}
          value={form.video_description}
          onChange={(v) => update({ video_description: v })}
        />

        {/*
          Counted as they type. The hashtag requirement is the most-skipped instruction on
          the form, and the server rejects a description without three — finding that out on
          submit means coming back eleven sections.
        */}
        <div
          className={[
            "rounded-lg px-4 py-3 border",
            hashtags >= 3
              ? "bg-green-500/5 border-green-500/20"
              : "bg-amber-500/5 border-amber-500/20",
          ].join(" ")}
        >
          <p className={["font-body text-xs", hashtags >= 3 ? "text-green-400/80" : "text-amber-400/80"].join(" ")}>
            {hashtags >= 3
              ? t("s11.hashtagsOk", { count: hashtags })
              : t("s11.hashtagsMore", { count: hashtags, more: 3 - hashtags })}
          </p>
        </div>

        <TextAreaField
          label={t("s11.keywords")}
          rows={3}
          max={500}
          hint={t("s11.keywordsHint")}
          value={form.youtube_keywords}
          onChange={(v) => update({ youtube_keywords: v })}
        />
      </div>
    );
  }

  // ---- 12. Final submission confirmation ----
  return (
    <div className="flex flex-col gap-5">
      <SectionHead index={12} title={t("s12.title")} />

      <div className="bg-[#1A0808] border border-white/[0.07] rounded-xl p-4 flex flex-col gap-3.5">
        <CheckRow
          checked={form.confirm_accurate}
          onChange={() => update({ confirm_accurate: !form.confirm_accurate })}
          label={t("s12.accurate")}
        />
        <CheckRow
          checked={form.confirm_names_spelled}
          onChange={() => update({ confirm_names_spelled: !form.confirm_names_spelled })}
          label={t("s12.names")}
        />
        <CheckRow
          checked={form.confirm_ai_disclosed}
          onChange={() => update({ confirm_ai_disclosed: !form.confirm_ai_disclosed })}
          label={t("s12.ai")}
        />
        <CheckRow
          checked={form.confirm_no_guarantee}
          onChange={() => update({ confirm_no_guarantee: !form.confirm_no_guarantee })}
          label={t("s12.noGuarantee")}
        />
        <CheckRow
          checked={form.confirm_corrections}
          onChange={() => update({ confirm_corrections: !form.confirm_corrections })}
          label={t("s12.corrections")}
        />
      </div>

      {/* Rights. Not on the paper form, but it is the only place the artist states that the
          video is theirs to distribute. */}
      <div className="bg-[#1A0808] border border-white/[0.07] rounded-xl p-4 flex flex-col gap-3.5">
        <CheckRow
          checked={form.owns_100_percent}
          onChange={() => update({ owns_100_percent: !form.owns_100_percent })}
          label={t("s12.owns")}
        />
        <CheckRow
          checked={form.no_unlicensed_content}
          onChange={() => update({ no_unlicensed_content: !form.no_unlicensed_content })}
          label={t("s12.noUnlicensed")}
        />
      </div>

      <TextAreaField
        label={t("s12.notes")}
        rows={3}
        value={form.additional_notes}
        onChange={(v) => update({ additional_notes: v })}
      />
      <TextField
        label={t("s12.submittedBy")}
        required
        value={form.submitted_by_name}
        onChange={(v) => update({ submitted_by_name: v })}
      />
    </div>
  );
}
