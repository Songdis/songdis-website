"use client";
import { useTranslations, useLocale } from "next-intl";
import LanguageTab from "@/components/dashboard/settings/LanguageTab";
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { request } from "@/lib/api/core";
import { useToast } from "@/components/ui/Toast";
import { useState, Suspense } from "react";
import Image from "next/image";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { GeneralTab } from "@/components/dashboard/settings/GeneralTab";
import ArtistProfileModal from "@/components/dashboard/settings/ArtistProfileModal";
import type { ArtistProfile } from "@/components/dashboard/settings/ArtistProfileModal";
import { useBilling } from "@/lib/hooks/useBilling";
import PlanGrid from "@/components/billing/PlanGrid";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import LoginSecurity from "@/components/dashboard/settings/LoginSecurity";
import { useChangePassword } from "@/lib/hooks/useAuth";

type Tab =
  | "general"
  | "artist-profile"
  | "ayo-ai"
  | "notification"
  | "security"
  | "subscription"
  | "language";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="font-montserrat text-white/60 text-xs">{label}</label>
      {children}
    </div>
  );
}

function Input({
  value,
  onChange,
  placeholder,
  type = "text",
  icon,
}: {
  value: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  type?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="relative">
      <input
        type={type}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        className="w-full min-h-[48px] bg-[#0E0808] border border-white/10 rounded-lg px-4 py-3 font-montserrat text-white text-sm placeholder:text-white/25 outline-none focus:border-[#C30100] transition-colors"
        style={icon ? { paddingInlineEnd: "2.5rem" } : {}}
      />
      {icon && (
        <div className="absolute end-3 top-1/2 -translate-y-1/2 text-white/30">
          {icon}
        </div>
      )}
    </div>
  );
}

function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      onClick={onChange}
      className={[
        "relative w-10 h-5 rounded-full transition-colors shrink-0 focus-visible:outline-none",
        checked ? "bg-[#C30100]" : "bg-white/10",
      ].join(" ")}
    >
      <span
        className={[
          "absolute top-[2px] start-[2px] w-4 h-4 rounded-full bg-white shadow transition-transform duration-200",
          checked ? "translate-x-[20px] rtl:-translate-x-[20px]" : "translate-x-0",
        ].join(" ")}
      />
    </button>
  );
}


function ArtistProfileTab() {
  const [profiles, setProfiles] = useState<ArtistProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingProfile, setEditingProfile] = useState<ArtistProfile | null>(
    null,
  );
  const [showSubscribePrompt, setShowSubscribePrompt] = useState(false);
  const { isLocked, artists } = useBilling(0);
  const router = useRouter();
  const t = useTranslations("dashboard.settings.profiles");
  // "Finish now" on the dashboard links here with ?finish=<artist id>: open that artist's editor.
  const finishId = useSearchParams().get("finish");


  const handleAddArtist = () => {
    if (isLocked || artists?.can_create === false) {
      setShowSubscribePrompt(true);
      return;
    }

    setEditingProfile(null);
    setShowEditModal(true);
  };

  useEffect(() => {
    setIsLoading(true);
    request<unknown>("/profile", { method: "GET" }, true).then((res) => {
      if (!res.error && res.data) {
        const raw = res.data as Record<string, unknown>;

        const list = Array.isArray(raw.profiles)
          ? raw.profiles
          : Array.isArray(res.data)
            ? res.data
            : Array.isArray(raw.data)
              ? raw.data
              : [];

        const mapped: ArtistProfile[] = (list as Record<string, unknown>[]).map((p) => ({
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
            avatar: (p.profile_image ??
              p.spotify_image_url ??
              p.avatar_url ??
              "/images/avatar-artiste.svg") as string,
          }));
        setProfiles(mapped);
        const toFinish = finishId ? mapped.find((p) => p.id === finishId) : undefined;
        if (toFinish) {
          setEditingProfile(toFinish);
          setShowEditModal(true);
        }
      }
      setIsLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // From the plan (Basic 1, Growth 3, Label unlimited, or an admin override), not a fixed 3:
  // a Label account with 3 artists was told it had hit a limit it does not have.
  const isAtLimit = artists?.limit != null && artists.can_create === false;

  const handleEdit = (profile: ArtistProfile) => {
    setEditingProfile(profile);
    setShowEditModal(true);
  };



  return (
    <>
      <div className="rounded-2xl border border-dashed border-[#C30100]/30 bg-[#180F0F] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#C30100]/10 border border-[#C30100]/20 flex items-center justify-center shrink-0">
              <UserGroupIcon />
            </div>
            <div>
              <p className="font-nulshock text-white text-sm uppercase tracking-wide">
                {t("title")}
              </p>
              <p className="font-montserrat text-xs mt-0.5">
                <span className="text-white/40">
                  {artists && artists.limit !== null
                    ? t("createdOf", { count: profiles.length, limit: artists.limit })
                    : t("created", { count: profiles.length })}
                  {artists && artists.limit === null && ` · ${t("unlimited")}`}
                </span>
                {isAtLimit && (
                  <span className="text-[#C30100] ms-2">
                    {t("limitReached")}
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {isLoading ? (
          <p className="font-montserrat text-white/30 text-sm text-center py-8">
            {t("loading")}
          </p>
        ) : profiles.length === 0 ? (
          <p className="font-montserrat text-white/30 text-sm text-center py-8">
            {t("none")}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-4">
            {profiles.map((profile) => (
              <ProfileCard
                key={profile.id}
                profile={profile}
                onEdit={() => handleEdit(profile)}
              />
            ))}
          </div>
        )}

        <button
          onClick={handleAddArtist}
          className="w-full rounded-xl border border-dashed border-[#C30100]/30 bg-transparent hover:bg-[#C30100]/5 transition-colors p-5 flex flex-col items-center gap-1.5"
        >
          <span className="text-white/40 text-2xl leading-none">+</span>
          <span className="font-montserrat text-white/50 text-sm">
            {profiles.length === 0 ? t("createFirst") : t("addAnother")}
          </span>
        </button>
      </div>

 
      <ConfirmDialog
        open={showSubscribePrompt}
        title={profiles.length === 0 ? t("choosePlan") : t("upgradeToAdd")}
        confirmLabel={t("viewPlans")}
        cancelLabel={t("notNow")}
        onConfirm={() => {
          setShowSubscribePrompt(false);
          router.replace("/dashboard/settings?tab=subscription");
        }}
        onCancel={() => setShowSubscribePrompt(false)}
        message={
          profiles.length === 0 ? (
            <p>{t("everyPlan")}</p>
          ) : (
            <p>
              {t.rich("planCovers", {
                count: artists?.limit ?? 1,
                b: (c) => <span className="text-white font-medium">{c}</span>,
              })}
            </p>
          )
        }
      />

      {showEditModal && (
        <ArtistProfileModal
          profile={editingProfile}
          onClose={() => setShowEditModal(false)}
          onSave={(updated) => {
            if (editingProfile) {
              setProfiles((prev) =>
                prev.map((p) => (p.id === updated.id ? updated : p)),
              );
            } else {
              setProfiles((prev) => [
                ...prev,
                { ...updated, id: String(Date.now()) },
              ]);
            }
            setShowEditModal(false);
          }}
        />
      )}
    </>
  );
}


function ProfileCard({
  profile,
  onEdit,
}: {
  profile: ArtistProfile;
  onEdit: () => void;
}) {
  const t = useTranslations("dashboard.settings.profiles");
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-[#0E0808] overflow-hidden">
      {/* Red header */}
      <div className="h-20 bg-[#C30100]" />

      <div className="flex flex-col items-center px-4 pb-4 -mt-8 relative z-10">
        <div className="relative w-16 h-16 rounded-full overflow-hidden border-4 border-[#0E0808] shrink-0 mb-3">
          <Image
            src={profile.avatar}
            alt={profile.stageName}
            fill
            className="object-cover"
            unoptimized
          />
        </div>
        <p className="font-nulshock text-white uppercase text-sm tracking-wide text-center">
          {profile.stageName}
        </p>
        <p className="font-montserrat text-white/40 text-xs mt-0.5 text-center">
          {profile.fullName}
        </p>

        <div className="flex flex-col gap-1.5 mt-3 w-full">
          <div className="flex items-center gap-2 text-white/40">
            <MailIcon />
            <span className="font-montserrat text-[11px] truncate">
              {profile.email}
            </span>
          </div>
          {profile.phone && (
            <div className="flex items-center gap-2 text-white/40">
              <PhoneIcon />
              <span className="font-montserrat text-[11px]">
                {profile.phone}
              </span>
            </div>
          )}
          {profile.dob && (
            <div className="flex items-center gap-2 text-white/40">
              <CalendarIcon />
              <span className="font-montserrat text-[11px]">{profile.dob}</span>
            </div>
          )}
          {profile.location && (
            <div className="flex items-center gap-2 text-white/40">
              <PinIcon />
              <span className="font-montserrat text-[11px]">
                {profile.location}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 mt-3">
          <InstagramIcon />
          <SpotifyIcon />
          <XIcon />
        </div>

        <button
          onClick={onEdit}
          className="mt-4 w-full flex items-center justify-center gap-2 font-montserrat text-white text-xs border border-white/20 rounded-full py-2.5 hover:border-white/40 transition-colors min-h-[44px]"
        >
          <EditIcon />
          {t("edit")}
        </button>
      </div>
    </div>
  );
}


function AyoAITab() {
  const [proactive, setProactive] = useState(true);
  const [autoDraft, setAutoDraft] = useState(true);
  const [trendAlerts, setTrendAlerts] = useState(true);
  const [artworkSuggestions, setArtworkSuggestions] = useState(true);
  const t = useTranslations("dashboard.settings.ayo");
  const items = [
    {
      id: "proactive",
      label: t("proactive"),
      desc: t("proactiveDesc"),
      checked: proactive,
      toggle: () => setProactive(!proactive),
    },
    {
      id: "autoDraft",
      label: t("autoDraft"),
      desc: t("autoDraftDesc"),
      checked: autoDraft,
      toggle: () => setAutoDraft(!autoDraft),
    },
    {
      id: "trends",
      label: t("trends"),
      desc: t("trendsDesc"),
      checked: trendAlerts,
      toggle: () => setTrendAlerts(!trendAlerts),
    },
    {
      id: "artwork",
      label: t("artwork"),
      desc: t("artworkDesc"),
      checked: artworkSuggestions,
      toggle: () => setArtworkSuggestions(!artworkSuggestions),
    },
  ];
  return (
    <div className="rounded-2xl border border-dashed border-[#C30100]/30 bg-[#180F0F] p-6">
      <p className="font-nulshock text-white uppercase text-sm tracking-wide mb-5">
        {t("title")}
      </p>
      <div className="flex flex-col gap-0 divide-y divide-white/[0.04]">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between py-4 gap-3"
          >
            <div className="min-w-0">
              <p className="font-montserrat text-white text-sm">{item.label}</p>
              <p className="font-montserrat text-white/40 text-xs mt-0.5">
                {item.desc}
              </p>
            </div>
            <Toggle checked={item.checked} onChange={item.toggle} />
          </div>
        ))}
      </div>
    </div>
  );
}

function NotificationTab() {
  const [streamMilestones, setStreamMilestones] = useState(true);
  const [earningsUpdates, setEarningsUpdates] = useState(true);
  const [playlistApprovals, setPlaylistApprovals] = useState(true);
  const t = useTranslations("dashboard.settings.notifications");
  const items = [
    {
      id: "milestones",
      label: t("milestones"),
      desc: t("milestonesDesc"),
      checked: streamMilestones,
      toggle: () => setStreamMilestones(!streamMilestones),
    },
    {
      id: "earnings",
      label: t("earnings"),
      desc: t("earningsDesc"),
      checked: earningsUpdates,
      toggle: () => setEarningsUpdates(!earningsUpdates),
    },
    {
      id: "playlists",
      label: t("playlists"),
      desc: t("playlistsDesc"),
      checked: playlistApprovals,
      toggle: () => setPlaylistApprovals(!playlistApprovals),
    },
  ];
  return (
    <div className="rounded-2xl border border-dashed border-[#C30100]/30 bg-[#180F0F] p-6">
      <p className="font-nulshock text-white uppercase text-sm tracking-wide mb-5">
        {t("title")}
      </p>
      <div className="flex flex-col gap-0 divide-y divide-white/[0.04]">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between py-4 gap-3"
          >
            <div className="min-w-0">
              <p className="font-montserrat text-white text-sm">{item.label}</p>
              <p className="font-montserrat text-white/40 text-xs mt-0.5">
                {item.desc}
              </p>
            </div>
            <Toggle checked={item.checked} onChange={item.toggle} />
          </div>
        ))}
      </div>
    </div>
  );
}

function SecurityTab() {
  const [current, setCurrent] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const t = useTranslations("dashboard.settings.security");
  const { mutate: changePassword, isLoading: saving, error: saveError } = useChangePassword();
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const save = () => {
    setSaved(false);
    setFormError(null);
    if (!current || !newPass) return setFormError(t("fillAll"));
    if (newPass.length < 8) return setFormError(t("tooShort"));
    if (newPass !== confirm) return setFormError(t("noMatch"));
    changePassword(
      { current_password: current, new_password: newPass, new_password_confirmation: confirm },
      () => { setSaved(true); setCurrent(""); setNewPass(""); setConfirm(""); },
    );
  };

  return (
    <>
    <div className="rounded-2xl border border-dashed border-[#C30100]/30 bg-[#180F0F] p-6">
      <p className="font-nulshock text-white uppercase text-sm tracking-wide mb-1">
        {t("title")}
      </p>
      <p className="font-montserrat text-white/40 text-xs mb-6">
        {t("subtitle")}
      </p>
      <div className="flex flex-col gap-4">
        <Field label={t("current")}>
          <Input
            value={current}
            onChange={setCurrent}
            placeholder={t("placeholder")}
            type={showCurrent ? "text" : "password"}
            icon={
              <EyeToggle
                show={showCurrent}
                onToggle={() => setShowCurrent(!showCurrent)}
              />
            }
          />
        </Field>
        <Field label={t("new")}>
          <Input
            value={newPass}
            onChange={setNewPass}
            placeholder={t("placeholder")}
            type={showNew ? "text" : "password"}
            icon={
              <EyeToggle show={showNew} onToggle={() => setShowNew(!showNew)} />
            }
          />
        </Field>
        <Field label={t("confirm")}>
          <Input
            value={confirm}
            onChange={setConfirm}
            placeholder={t("placeholder")}
            type={showConfirm ? "text" : "password"}
            icon={
              <EyeToggle
                show={showConfirm}
                onToggle={() => setShowConfirm(!showConfirm)}
              />
            }
          />
        </Field>
        {(formError || saveError) && <p className="font-montserrat text-red-400 text-xs" role="alert">{formError ?? saveError}</p>}
        {saved && <p className="font-montserrat text-emerald-400/80 text-xs">{t("saved")}</p>}
        <div className="flex justify-end mt-2">
          <button type="button" onClick={save} disabled={saving} className="font-nulshock text-white uppercase text-xs tracking-widest rounded-full border border-[#C30100] bg-[#C30100]/10 hover:bg-[#C30100] px-8 py-3.5 transition-all w-full min-h-[48px] disabled:opacity-50">
            {saving ? t("working") : t("update")}
          </button>
        </div>
      </div>
    </div>
    <LoginSecurity />
    </>
  );
}

function EyeToggle({
  show,
  onToggle,
}: {
  show: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className="text-white/30 hover:text-white/60 transition-colors"
    >
      <EyeOffIcon />
    </button>
  );
}

function SubscriptionTab() {
  const {
    isLoading,
    status,
    planName,
    isActive,
    isExpired,
    isTrialing,
    endDate,
    daysUntilExpiry,
    autoRenew,
    renewsManually,
    refresh: refreshBilling,
  } = useBilling();

  const [cancelling, setCancelling] = useState(false);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const { success, error: toastError } = useToast();
  const t = useTranslations("dashboard.settings.subscription");
  const locale = useLocale();

  const handleCancel = async () => {
    setConfirmCancelOpen(false);
    setCancelling(true);
    try {
      const { cancelBilling } = await import("@/lib/api/billing");
      const res = await cancelBilling();

      if (res.error) {
        toastError(t("cancelFailed"), res.error);
      } else {
        success(
          t("cancelled"),
          res.message ?? t("cancelledBody")
        );
        refreshBilling();
      }
    } catch {
      toastError(t("cancelFailed"), t("wentWrong"));
    } finally {
      setCancelling(false);
    }
  };


  const handleResume = async () => {
    setResuming(true);
    try {
      const { resumeBilling } = await import("@/lib/api/billing");
      const res = await resumeBilling();

      if (res.error) {
        toastError(t("resumeFailed"), res.error);
        return;
      }

      if (res.data?.requires_portal && res.data.portal_url) {
        window.location.href = res.data.portal_url;
        return;
      }

      success(t("resumed"), res.message ?? t("resumedBody"));
      refreshBilling();
    } catch {
      toastError(t("resumeFailed"), t("wentWrong"));
    } finally {
      setResuming(false);
    }
  };


  const handlePortal = async () => {
    setOpeningPortal(true);
    try {
      const { createPortalSession } = await import("@/lib/api/billing");
      const res = await createPortalSession();

      if (res.data?.portal_url) {
        window.location.href = res.data.portal_url;
      } else {
        toastError(t("unavailable"), res.error ?? t("portalFailed"));
      }
    } catch {
      toastError(t("unavailable"), t("portalFailed"));
    } finally {
      setOpeningPortal(false);
    }
  };

  const dateStr = endDate
    ? new Date(endDate).toLocaleDateString(locale, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <div className="rounded-2xl border border-dashed border-[#C30100]/30 bg-[#180F0F] p-6">
      <p className="font-nulshock text-white uppercase text-sm tracking-wide mb-1">
        {t("title")}
      </p>
      <p className="font-montserrat text-white/40 text-xs mb-6">
        {t("subtitle")}
      </p>

      {/* Current plan summary */}
      {!isLoading && isActive && (
        <div className="mb-6 rounded-xl border border-white/[0.08] bg-[#0E0808] px-4 py-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-nulshock text-white uppercase text-xs tracking-wide">
                  {planName ?? t("activePlan")}
                </p>
                {isTrialing && (
                  <span className="font-montserrat text-[10px] rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/25 px-2 py-0.5">
                    {t("trial")}
                  </span>
                )}
                {status?.source === "legacy" && (
                  <span className="font-montserrat text-[10px] rounded-full bg-white/[0.06] text-white/50 border border-white/10 px-2 py-0.5">
                    {t("existing")}
                  </span>
                )}
                {status?.cancel_at_period_end && (
                  <span className="font-montserrat text-[10px] rounded-full bg-[#C30100]/15 text-[#C30100] border border-[#C30100]/30 px-2 py-0.5">
                    {t("cancelsAtEnd")}
                  </span>
                )}
              </div>

              <p className="font-montserrat text-white/40 text-[11px] mt-1.5">
                {dateStr
                  ? autoRenew && !status?.cancel_at_period_end
                    ? t("renewsOn", { date: dateStr })
                    : t("accessUntil", { date: dateStr })
                  : t("active")}
                {daysUntilExpiry !== null && daysUntilExpiry <= 14 && daysUntilExpiry >= 0
                  ? ` · ${
                      daysUntilExpiry === 0
                        ? t("expiresToday")
                        : t("daysLeft", { count: daysUntilExpiry })
                    }`
                  : ""}
              </p>


              {renewsManually && !status?.cancel_at_period_end && (
                <p className="font-montserrat text-white/30 text-[11px] mt-1">
                  {t("manualRenew")}
                </p>
              )}
            </div>

            {status?.artists && (
              <div className="text-end shrink-0">
                <p className="font-nulshock text-white text-lg">
                  {status.artists.used}
                  <span className="text-white/30 text-sm">
                    /{status.artists.limit === null ? "∞" : status.artists.limit}
                  </span>
                </p>
                <p className="font-montserrat text-white/30 text-[10px]">
                  {t("profilesLabel", { count: status.artists.limit ?? 2 })}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {!isLoading && isExpired && (
        <div className="mb-6 rounded-xl border border-[#C30100]/30 bg-[#C30100]/[0.07] px-4 py-3">
          <p className="font-montserrat text-white text-xs">
            {dateStr ? t("expiredOn", { date: dateStr }) : t("expired")}
          </p>
        </div>
      )}


      <PlanGrid onChanged={refreshBilling} />


      {isActive && status?.source !== "legacy" && (
        <div className="mt-5 pt-5 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-center gap-3">
          {status?.track === "usd_card" && (
            <button
              onClick={handlePortal}
              disabled={openingPortal}
              className="font-nulshock uppercase text-[10px] tracking-widest rounded-full border border-white/20 px-5 py-2.5 text-white/70 hover:text-white hover:border-white/40 transition-colors disabled:opacity-40 min-h-[44px]"
            >
              {openingPortal ? t("opening") : t("managePayment")}
            </button>
          )}

          {status?.cancel_at_period_end ? (
            <button
              onClick={handleResume}
              disabled={resuming}
              className="font-nulshock uppercase text-[10px] tracking-widest rounded-full border border-[#C30100] bg-[#C30100]/10 hover:bg-[#C30100] px-5 py-2.5 text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 min-h-[44px]"
            >
              {resuming && (
                <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12a9 9 0 11-6.219-8.56" />
                </svg>
              )}
              {resuming ? t("resuming") : t("keep")}
            </button>
          ) : (
            <button
              onClick={() => setConfirmCancelOpen(true)}
              disabled={cancelling}
              className="font-nulshock uppercase text-[10px] tracking-widest rounded-full border border-white/20 px-5 py-2.5 text-white/50 hover:text-[#C30100] hover:border-[#C30100]/50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 min-h-[44px]"
            >
              {cancelling && (
                <svg
                  className="animate-spin"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M21 12a9 9 0 11-6.219-8.56" />
                </svg>
              )}
              {cancelling ? t("cancelling") : t("cancel")}
            </button>
          )}
        </div>
      )}

      {status?.cancel_at_period_end && (
        <p className="font-montserrat text-white/35 text-[11px] text-center mt-3">
          {status.end_date
            ? t("endsOn", { date: new Date(status.end_date).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" }) })
            : t("changeMind")}
        </p>
      )}

      <div className="flex items-center justify-center gap-2 mt-5">
        <span className="w-2 h-2 rounded-full bg-[#C30100]" />
        <p className="font-montserrat text-white/40 text-xs">
          {t("enterprise")}
        </p>
      </div>

      <ConfirmDialog
        open={confirmCancelOpen}
        destructive
        busy={cancelling}
        title={t("confirmTitle")}
        confirmLabel={t("confirmYes")}
        cancelLabel={t("confirmKeep")}
        onConfirm={handleCancel}
        onCancel={() => setConfirmCancelOpen(false)}
        message={
          <>
            <p>
              {t.rich("keepUntil", {
                date: status?.end_date
                  ? new Date(status.end_date).toLocaleDateString(locale, { month: "long", day: "numeric", year: "numeric" })
                  : t("periodEnd"),
                b: (c) => <span className="text-white font-medium">{c}</span>,
              })}
            </p>
            <p className="mt-2 text-white/40">
              {autoRenew
                ? t("changeMindThen")
                : t("releasesStayLive")}
            </p>
          </>
        }
      />
    </div>
  );
}

const TABS: { id: Tab; label: string }[] = [
  { id: "general", label: "general" },
  { id: "artist-profile", label: "artistProfile" },
  { id: "ayo-ai", label: "ayo" },
  { id: "notification", label: "notification" },
  { id: "security", label: "security" },
  { id: "subscription", label: "subscription" },
  { id: "language", label: "language" },
];

function SettingsContent() {
  const searchParams = useSearchParams();
  const tTabs = useTranslations("dashboard.settings.tabs");
  const router = useRouter();


  const requestedTab = searchParams.get("tab");
  const initialTab: Tab = TABS.some((t) => t.id === requestedTab)
    ? (requestedTab as Tab)
    : "general";

  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const [showNewProfileModal, setShowNewProfileModal] = useState(false);
  const isArtistProfile = activeTab === "artist-profile";

  useEffect(() => {
    if (requestedTab && TABS.some((t) => t.id === requestedTab) && requestedTab !== activeTab) {
      setActiveTab(requestedTab as Tab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedTab]);

  const selectTab = (tab: Tab) => {
    setActiveTab(tab);
    router.replace(`/dashboard/settings?tab=${tab}`, { scroll: false });
  };

  return (
    <DashboardLayout
      pageTitle={tTabs("pageTitle")}
      customCta={
        isArtistProfile
          ? {
              label: tTabs("createProfile"),
              onClick: () => setShowNewProfileModal(true),
            }
          : undefined
      }
    >
      <div className="flex flex-col gap-5">
        <div>
          <p className="font-montserrat text-white/50 text-sm mt-1">
            {tTabs("subtitle")}
          </p>
        </div>
        <div className="flex gap-1 border border-dashed border-[#C30100]/30 rounded-2xl p-1 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => selectTab(tab.id)}
              className={[
                "font-nulshock uppercase text-xs tracking-widest px-4 py-2.5 rounded-xl whitespace-nowrap transition-all min-h-[40px]",
                activeTab === tab.id
                  ? "bg-white/10 text-white"
                  : "text-white/40 hover:text-white/70",
              ].join(" ")}
            >
              {tTabs(tab.label)}
            </button>
          ))}
        </div>
        {activeTab === "general" && <GeneralTab />}
        {activeTab === "artist-profile" && <ArtistProfileTab />}
        {activeTab === "ayo-ai" && <AyoAITab />}
        {activeTab === "notification" && <NotificationTab />}
        {activeTab === "security" && <SecurityTab />}
        {activeTab === "subscription" && <SubscriptionTab />}
        {activeTab === "language" && <LanguageTab />}
      </div>

      {showNewProfileModal && (
        <ArtistProfileModal
          profile={null}
          onClose={() => setShowNewProfileModal(false)}
          onSave={() => setShowNewProfileModal(false)}
        />
      )}
    </DashboardLayout>
  );
}

function EyeOffIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}
function CalendarIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}
function MailIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  );
}
function PhoneIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81a19.79 19.79 0 01-3.07-8.68A2 2 0 012 .1h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 7.91a16 16 0 006.29 6.29l1.17-1.17a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0121.92 15z" />
    </svg>
  );
}
function PinIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}
function EditIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}
function UserGroupIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#C30100"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 00-3-3.87" />
      <path d="M16 3.13a4 4 0 010 7.75" />
    </svg>
  );
}
function InstagramIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-white/30"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

export default function SettingsPage() {
  const tTabs = useTranslations("dashboard.settings.tabs");
  return (
    <Suspense
      fallback={
        <DashboardLayout pageTitle={tTabs("pageTitle")}>
          <div className="flex justify-center py-20">
            <svg className="animate-spin" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#C30100" strokeWidth="2">
              <path d="M21 12a9 9 0 11-6.219-8.56" />
            </svg>
          </div>
        </DashboardLayout>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}

function SpotifyIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="text-white/30"
    >
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
    </svg>
  );
}
function XIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="text-white/30"
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}
