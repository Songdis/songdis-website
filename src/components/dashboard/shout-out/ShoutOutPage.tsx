"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import {
  createTopup,
  downloadFansTemplate,
  getShoutOut,
  getTopup,
  importFans,
  naira,
  previewShoutOut,
  quoteShoutOut,
  renderWhatsApp,
  sendShoutOut,
  sendWhatsAppShoutOut,
  wordDate,
  type ShoutOutOverview,
  type ShoutOutQuote,
  type ShoutOutTopup,
} from "@/lib/api/shout-out";

/* ── Shared styles (same on mobile and web) ── */
const panel = "rounded-3xl border border-white/[0.07] bg-[#160F0F]";
const fieldLabel = "font-body text-white/55 text-sm mb-2 block";
const field =
  "w-full rounded-2xl border border-white/[0.09] bg-[#0D0808] px-4 py-3.5 font-body text-white text-[15px] placeholder:text-white/30 focus:outline-none focus:border-[#C30100]/70 transition-colors";
const selectField = `${field} appearance-none pr-10 bg-no-repeat bg-[right_1rem_center] bg-[length:12px] bg-[url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12' fill='none' stroke='%23ffffff99' stroke-width='1.5'%3E%3Cpath d='M3 4.5 6 1.5 9 4.5M3 7.5 6 10.5 9 7.5'/%3E%3C/svg%3E")]`;
const redPill =
  "w-full font-heading text-white uppercase text-xs tracking-[0.18em] rounded-full bg-[#C30100] hover:bg-[#a80000] disabled:opacity-40 disabled:cursor-not-allowed min-h-[52px] transition-colors shadow-[0_8px_24px_-8px_rgba(195,1,0,0.6)]";
const outlinePill =
  "w-full font-heading text-white uppercase text-xs tracking-[0.18em] rounded-full border border-white/20 hover:border-white/50 min-h-[48px] transition-colors";

export function ShoutOutPage() {
  const t = useTranslations("dashboard.shoutOut");
  const [data, setData] = useState<ShoutOutOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Back from the Bachs payment page: ?topup=<reference>.
  const [returningTopup] = useState<string | null>(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("topup")
  );
  const [topupOpen, setTopupOpen] = useState(returningTopup !== null);
  const [fansOpen, setFansOpen] = useState(false);
  const [toast, setToast] = useState<(SentInfo & { id: number }) | null>(null);
  const toastSeq = useRef(0);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("topup") || url.searchParams.has("topup_cancelled")) {
      url.searchParams.delete("topup");
      url.searchParams.delete("topup_cancelled");
      window.history.replaceState(null, "", url.pathname + (url.search ? url.search : ""));
    }
  }, []);

  const apply = useCallback((res: Awaited<ReturnType<typeof getShoutOut>>) => {
    if (res.error || !res.data) {
      setError(res.error ?? t("loadFailed"));
      return;
    }
    setError(null);
    setData(res.data);
  }, [t]);

  const load = useCallback(() => {
    getShoutOut().then(apply);
  }, [apply]);

  useEffect(() => {
    let alive = true;
    getShoutOut().then((res) => alive && apply(res));
    return () => {
      alive = false;
    };
  }, [apply]);

  if (error && !data) return <p className="font-body text-white/60 text-sm">{error}</p>;
  if (!data) return <div className="h-64 rounded-3xl bg-white/[0.03] animate-pulse" />;

  return (
    <div className="flex flex-col gap-4 sm:gap-5 max-w-6xl">
      <div className="mb-1 max-w-3xl">
        <h2 className="font-body font-bold text-white text-[26px] sm:text-3xl leading-tight tracking-tight">
          {t("headline")}
        </h2>
        <p className="font-body text-white/50 text-sm mt-2">
          {t("freeMonthly", { count: data.free_monthly })}
          {data.free_remaining < data.free_monthly ? ` · ${t("freeLeft", { count: data.free_remaining })}` : ""}
        </p>
      </div>

      {/* Mobile: cards, form, history stacked. Desktop: form on the left, cards and history in a right-hand column. */}
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] items-start">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-start-2 lg:row-start-1">
          <div className={`${panel} p-4 sm:p-5 flex flex-col min-w-0`}>
            <p className="font-body text-white/55 text-sm">{t("balance")}</p>
            <BalanceAmount kobo={data.balance_kobo} />
            <p className="font-body text-white/45 text-xs mt-1 flex-1">{t("payAsYouGo")}</p>
            <button onClick={() => setTopupOpen(true)} className={`${outlinePill} mt-4`}>
              {t("topUp")}
            </button>
          </div>
          <div className={`${panel} p-4 sm:p-5 flex flex-col min-w-0`}>
            <p className="font-body text-white/55 text-sm">{t("fans")}</p>
            <p className="font-heading text-white text-3xl mt-1">{data.fans.total.toLocaleString()}</p>
            <p className="font-body text-white/45 text-xs mt-1 flex-1">
              {data.fans.unsubscribed ? t("unsubscribed", { count: data.fans.unsubscribed }) : t("fromPresaves")}
            </p>
            <button onClick={() => setFansOpen(true)} className={`${redPill} mt-4 min-h-[48px]`}>
              {t("addFans")}
            </button>
          </div>
        </div>

        <div className="lg:col-start-1 lg:row-start-1 lg:row-span-2">
          <Compose
            data={data}
            onSent={(info) => {
              load();
              toastSeq.current += 1;
              setToast({ ...info, id: toastSeq.current });
            }}
            onTopUp={() => setTopupOpen(true)}
            onAddFans={() => setFansOpen(true)}
          />
        </div>

        <div className="lg:col-start-2 lg:row-start-2">
          <History data={data} />
        </div>
      </div>

      {topupOpen && (
        <TopupModal
          minKobo={data.min_topup_kobo}
          returningReference={returningTopup}
          onClose={() => setTopupOpen(false)}
          onPaid={load}
        />
      )}
      {toast && <SentToast key={toast.id} info={toast} onDone={() => setToast(null)} />}
      {fansOpen && <AddFansModal releases={data.releases} onClose={() => setFansOpen(false)} onDone={load} />}
    </div>
  );
}

/* ── New Shout Out ── */

function Compose({
  data,
  onSent,
  onTopUp,
  onAddFans,
}: {
  data: ShoutOutOverview;
  onSent: (info: SentInfo) => void;
  onTopUp: () => void;
  onAddFans: () => void;
}) {
  const [artistId, setArtistId] = useState<number | null>(data.artists[0]?.id ?? null);
  const [channel, setChannel] = useState<"email" | "whatsapp">("email");
  const canWhatsApp = data.whatsapp.templates.length > 0;
  const [releaseId, setReleaseId] = useState<number | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [buttonLabel, setButtonLabel] = useState(data.button_labels[0] ?? "Listen now");
  const [link, setLink] = useState("");
  const [quote, setQuote] = useState<ShoutOutQuote | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState<{ from: string; reply_to: string; subject: string; html: string } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const t = useTranslations("dashboard.shoutOut");

  useEffect(() => {
    let alive = true;
    quoteShoutOut(releaseId, "email", artistId).then((res) => alive && res.data && setQuote(res.data));
    return () => {
      alive = false;
    };
  }, [releaseId, artistId, data.balance_kobo, data.fans.total, data.free_remaining]);

  // Only this artist's releases, and only this artist's fans for "All fans".
  const artist = data.artists.find((a) => a.id === artistId);
  const artistReleases = data.fans.by_release.filter((r) => r.artist_profile_id === artistId);

  const recipients = quote?.recipients ?? 0;
  const short = (quote?.shortfall_kobo ?? 0) > 0;
  const ready = !!artistId && subject.trim().length >= 3 && body.trim().length >= 5 && recipients > 0;
  const priceTag = quote && quote.cost_kobo === 0 ? t("free") : naira(quote?.cost_kobo ?? 0);

  const payload = () => ({
    artist_profile_id: artistId as number,
    subject: subject.trim(),
    body: body.trim(),
    link_url: link.trim() || undefined,
    button_label: link.trim() ? buttonLabel : undefined,
  });

  const openPreview = async () => {
    if (!artistId) return;
    setPreviewing(true);
    const res = await previewShoutOut(payload());
    setPreviewing(false);
    if (res.error || !res.data) {
      setMessage({ ok: false, text: res.errors?.link_url?.[0] ?? res.error ?? t("previewFailed") });
      return;
    }
    setPreview(res.data);
  };

  const send = async () => {
    if (!artistId) return;
    setSending(true);
    setMessage(null);
    const res = await sendShoutOut({ ...payload(), music_upload_id: releaseId });
    setSending(false);
    setConfirming(false);
    if (res.error) {
      setMessage({ ok: false, text: res.errors?.link_url?.[0] ?? res.error });
      return;
    }
    const n = res.data?.recipients_count ?? recipients;
    setSubject("");
    setBody("");
    setLink("");
    onSent({
      channel: "email",
      title: t("sentTitle"),
      detail: `${t("onItsWayEmail", { count: n })} · ${priceTag}`,
    });
  };

  if (data.artists.length === 0) {
    return (
      <div className={`${panel} p-5`}>
        <p className="font-body text-white/60 text-sm">{t("noArtist")}</p>
      </div>
    );
  }

  return (
    <div className={`${panel} p-5 sm:p-7`}>
      <p className="font-heading text-white uppercase text-base tracking-[0.12em]">{t("newShoutOut")}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-5 mt-5">
        <label>
          <span className={fieldLabel}>{t("from")}</span>
          <select
            value={artistId ?? ""}
            onChange={(e) => {
              setArtistId(Number(e.target.value));
              setReleaseId(null); // a release belongs to one artist
            }}
            className={selectField}
          >
            {data.artists.map((a) => (
              <option key={a.id} value={a.id}>
                {a.stage_name}
              </option>
            ))}
          </select>
        </label>
        {channel === "email" && (
          <label>
            <span className={fieldLabel}>{t("to")}</span>
            <select
              value={releaseId ?? ""}
              onChange={(e) => setReleaseId(e.target.value ? Number(e.target.value) : null)}
              className={selectField}
            >
              <option value="">{artist?.stage_name ? t("allArtistFans", { name: artist.stage_name, count: artist?.fans ?? 0 }) : t("allFans", { count: artist?.fans ?? 0 })}</option>
              {artistReleases.map((r) => (
                <option key={r.id} value={r.id}>
                  {t("presavedRelease", { title: r.title, count: r.fans })}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <span className={`${fieldLabel} mt-5`}>{t("sendVia")}</span>
      <div className="grid grid-cols-2 gap-3">
        <ChannelTile selected={channel === "email"} onClick={() => setChannel("email")} price={naira(data.price_kobo)} label={t("email")}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="2.5" />
            <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
          </svg>
        </ChannelTile>

        <ChannelTile
          selected={channel === "whatsapp"}
          onClick={canWhatsApp ? () => setChannel("whatsapp") : undefined}
          price={naira(data.whatsapp_price_kobo)}
          label="WhatsApp"
          note={canWhatsApp ? t("waNote") : data.whatsapp.release_day ? t("waReleaseDay") : t("comingSoon")}
        >
          <WhatsAppLogo size={28} />
        </ChannelTile>
      </div>

      {channel === "whatsapp" ? (
        <WhatsAppForm data={data} artistId={artistId} onSent={onSent} onTopUp={onTopUp} />
      ) : (
      <>
      <label className="block mt-5">
        <span className={fieldLabel}>{t("subject")}</span>
        <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} placeholder={t("subjectPlaceholder")} className={field} />
      </label>

      <label className="block mt-5">
        <span className={fieldLabel}>{t("message")}</span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={5000}
          rows={5}
          placeholder={t("messagePlaceholder")}
          className={`${field} resize-y min-h-[140px]`}
        />
      </label>

      <span className={`${fieldLabel} mt-5`}>{t("button")}</span>
      <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-2.5">
        <select value={buttonLabel} onChange={(e) => setButtonLabel(e.target.value)} className={selectField} aria-label={t("buttonText")}>
          {data.button_labels.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <input value={link} onChange={(e) => setLink(e.target.value)} placeholder={t("pasteLink")} inputMode="url" className={field} aria-label={t("buttonLink")} />
      </div>

      <div className="mt-7">
        {recipients === 0 ? (
          <button onClick={onAddFans} className={redPill}>
            {t("addFansToSend")}
          </button>
        ) : short ? (
          <button onClick={onTopUp} className={redPill}>
            {t("topUpToSend", { amount: naira(quote!.shortfall_kobo) })}
          </button>
        ) : confirming ? (
          <div className="flex flex-col gap-2 animate-[so-in_220ms_ease-out]">
            <p className="font-body text-white/55 text-xs text-center">
              {t("confirmSend", { count: recipients, price: priceTag })}
            </p>
            <button onClick={send} className={`${redPill} active:scale-[0.98]`} disabled={sending}>
              {sending ? <Sending /> : `${t("confirm")} · ${priceTag}`}
            </button>
            <button onClick={() => setConfirming(false)} disabled={sending} className="font-body text-white/50 hover:text-white text-sm py-1">
              {t("cancel")}
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirming(true)} className={redPill} disabled={!ready}>
            {t("send")} · {priceTag}
          </button>
        )}

        {quote && recipients > 0 && quote.free_applied > 0 && quote.cost_kobo > 0 && (
          <p className="font-body text-white/40 text-xs text-center mt-2">
            {t("freeThen", { count: quote.free_applied, price: naira(quote.price_kobo) })}
          </p>
        )}

        <button onClick={openPreview} disabled={!artistId || previewing} className="block mx-auto mt-4 font-body text-white/80 hover:text-white text-sm underline underline-offset-4 decoration-white/40">
          {previewing ? t("loadingPreview") : t("preview")}
        </button>

        {message && (
          <p className={`font-body text-sm text-center mt-3 ${message.ok ? "text-[#25D366]" : "text-[#ff6b6b]"}`}>{message.text}</p>
        )}
      </div>
      </>
      )}

      {preview && <PreviewModal preview={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}

function ChannelTile({
  selected,
  onClick,
  price,
  label,
  note,
  children,
}: {
  selected: boolean;
  onClick?: () => void;
  price: string;
  label: string;
  note?: string;
  children: React.ReactNode;
}) {
  const disabled = !onClick;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={`relative rounded-2xl px-3 py-5 flex flex-col items-center text-center transition-colors ${
        selected ? "border-2 border-[#C30100] bg-[#2A0D0B]" : "border border-white/[0.08] bg-[#100A0A]"
      } ${disabled ? "cursor-not-allowed" : "hover:border-white/25"}`}
    >
      {selected && (
        <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#C30100] flex items-center justify-center">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </span>
      )}
      {children}
      <p className={`font-body font-semibold text-base mt-2.5 ${disabled ? "text-white/60" : "text-white"}`}>{label}</p>
      <span className={`mt-2 rounded-full px-3 py-1 font-body text-xs font-semibold ${disabled ? "bg-white/[0.06] text-white/55" : "bg-white/[0.08] text-white"}`}>{price}</span>
      {note && <span className="mt-1.5 font-body text-[#25D366] text-xs font-medium leading-snug">{note}</span>}
    </button>
  );
}

/* ── WhatsApp: approved messages to one release's pre-savers ── */

function WhatsAppForm({
  data,
  artistId,
  onSent,
  onTopUp,
}: {
  data: ShoutOutOverview;
  artistId: number | null;
  onSent: (info: SentInfo) => void;
  onTopUp: () => void;
}) {
  const templates = data.whatsapp.templates;
  const releases = data.fans.by_release.filter((r) => r.whatsapp_fans > 0 && r.artist_profile_id === artistId);
  const [kind, setKind] = useState(templates[0]?.key);
  const [chosenRelease, setReleaseId] = useState<number | null>(null);
  // The chosen release if it's this artist's, else their first.
  const releaseId = releases.some((r) => r.id === chosenRelease) ? chosenRelease : releases[0]?.id ?? null;
  const [date, setDate] = useState("");
  const [link, setLink] = useState("");
  const [quote, setQuote] = useState<ShoutOutQuote | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const tr = useTranslations("dashboard.shoutOut");

  const template = templates.find((t) => t.key === kind) ?? templates[0];
  const release = releases.find((r) => r.id === releaseId);
  const artist = data.artists.find((a) => a.id === artistId)?.stage_name ?? "";
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (!releaseId) return;
    let alive = true;
    quoteShoutOut(releaseId, "whatsapp").then((res) => alive && res.data && setQuote(res.data));
    return () => {
      alive = false;
    };
  }, [releaseId, data.balance_kobo]);

  if (releases.length === 0) {
    return (
      <p className="font-body text-white/55 text-sm mt-5">
        {tr("waNoFans")}
      </p>
    );
  }

  const fourth = template?.needs === "date" ? wordDate(date) : link.trim();
  const ready = !!artistId && !!template && !!releaseId && !!fourth && (template.needs === "date" ? date >= today : /^https?:\/\/\S+\.\S+/.test(link.trim()));
  const recipients = releaseId ? quote?.recipients ?? 0 : 0;
  const short = (quote?.shortfall_kobo ?? 0) > 0;
  const priceTag = naira(quote?.cost_kobo ?? 0);
  const text = template
    ? renderWhatsApp(template.text, ["Ada", release?.title ?? "your release", artist, fourth || (template.needs === "date" ? "[date]" : "[link]")])
    : "";

  const send = async () => {
    if (!artistId || !template || !releaseId) return;
    setSending(true);
    setMessage(null);
    const res = await sendWhatsAppShoutOut({
      artist_profile_id: artistId,
      kind: template.key,
      music_upload_id: releaseId,
      ...(template.needs === "date" ? { date } : { link_url: link.trim() }),
    });
    setSending(false);
    setConfirming(false);
    if (res.error) {
      setMessage({ ok: false, text: res.errors?.date?.[0] ?? res.errors?.link_url?.[0] ?? res.error });
      return;
    }
    setLink("");
    setDate("");
    onSent({
      channel: "whatsapp",
      title: tr("sentWaTitle"),
      detail: `${tr("onItsWay", { count: recipients })} · ${priceTag}`,
    });
  };

  return (
    <>
      {data.whatsapp.release_day && (
        <p className="font-body text-white/45 text-xs mt-4 leading-relaxed">
          {tr("waReleaseDayNote")}
        </p>
      )}

      <span className={`${fieldLabel} mt-5`}>{tr("message")}</span>
      <div className="grid grid-cols-2 gap-2.5">
        {templates.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setKind(t.key)}
            aria-pressed={t.key === template?.key}
            className={`rounded-2xl px-4 py-3 font-body text-sm text-left transition-colors ${
              t.key === template?.key ? "border-2 border-[#25D366] bg-[#0E1F14] text-white" : "border border-white/[0.09] bg-[#0D0808] text-white/70 hover:border-white/25"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <label className="block mt-5">
        <span className={fieldLabel}>{tr("toPresavers")}</span>
        <select value={releaseId ?? ""} onChange={(e) => setReleaseId(Number(e.target.value))} className={selectField}>
          {releases.map((r) => (
            <option key={r.id} value={r.id}>
              {tr("onWhatsApp", { title: r.title, count: r.whatsapp_fans })}
            </option>
          ))}
        </select>
      </label>

      {template?.needs === "date" ? (
        <label className="block mt-5">
          <span className={fieldLabel}>{tr("releaseDate")}</span>
          <input type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} className={`${field} [color-scheme:dark]`} />
        </label>
      ) : (
        <label className="block mt-5">
          <span className={fieldLabel}>{tr("link")}</span>
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder={tr("linkPlaceholder")} inputMode="url" className={field} />
        </label>
      )}

      <span className={`${fieldLabel} mt-5`}>{tr("whatFansGet")}</span>
      <div className="rounded-2xl bg-[#0B141A] p-3.5">
        <div className="max-w-[92%] rounded-xl rounded-tl-sm bg-[#202C33] px-3.5 py-2.5 font-body text-[14px] leading-relaxed text-[#E9EDEF] whitespace-pre-line break-words">
          {text}
          <p className="text-[#8696A0] text-xs mt-1.5">Reply STOP to opt out</p>
        </div>
      </div>
      <p className="font-body text-white/35 text-[11px] mt-2">{tr("waSampleNote")}</p>

      <div className="mt-7">
        {recipients === 0 ? (
          <button className={redPill} disabled>
            {tr("noFansToSend")}
          </button>
        ) : short ? (
          <button onClick={onTopUp} className={redPill}>
            {tr("topUpToSend", { amount: naira(quote!.shortfall_kobo) })}
          </button>
        ) : confirming ? (
          <div className="flex flex-col gap-2 animate-[so-in_220ms_ease-out]">
            <p className="font-body text-white/55 text-xs text-center">
              {tr("confirmSend", { count: recipients, price: priceTag })}
            </p>
            <button onClick={send} className={`${redPill} active:scale-[0.98]`} disabled={sending}>
              {sending ? <Sending /> : `${tr("confirm")} · ${priceTag}`}
            </button>
            <button onClick={() => setConfirming(false)} disabled={sending} className="font-body text-white/50 hover:text-white text-sm py-1">
              {tr("cancel")}
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirming(true)} className={redPill} disabled={!ready}>
            {tr("sendOnWhatsApp")} · {priceTag}
          </button>
        )}

        {message && (
          <p className={`font-body text-sm text-center mt-3 ${message.ok ? "text-[#25D366]" : "text-[#ff6b6b]"}`}>{message.text}</p>
        )}
      </div>
    </>
  );
}

function PreviewModal({
  preview,
  onClose,
}: {
  preview: { from: string; reply_to: string; subject: string; html: string };
  onClose: () => void;
}) {
  const t = useTranslations("dashboard.shoutOut");
  return (
    <Sheet onClose={onClose} label={t("emailPreview")} wide>
      <div className="px-5 pt-5 pb-3 border-b border-white/[0.06] font-body text-xs leading-relaxed">
        <p className="text-white/45">{t.rich("previewFrom", { value: preview.from, b: (c) => <span className="text-white/85">{c}</span> })}</p>
        <p className="text-white/45">{t.rich("previewReplyTo", { value: preview.reply_to, b: (c) => <span className="text-white/85">{c}</span> })}</p>
        <p className="text-white text-sm font-semibold mt-1 truncate">{preview.subject}</p>
      </div>
      <iframe title={t("emailPreview")} srcDoc={preview.html} sandbox="" className="w-full flex-1 min-h-[60vh] bg-[#f4f4f5]" />
      <p className="font-body text-white/35 text-[11px] px-5 py-3">{t("previewNote")}</p>
    </Sheet>
  );
}

/* ── Add fans ── */

function AddFansModal({
  releases,
  onClose,
  onDone,
}: {
  releases: ShoutOutOverview["releases"];
  onClose: () => void;
  onDone: () => void;
}) {
  const [releaseId, setReleaseId] = useState<number | null>(releases[0]?.id ?? null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const t = useTranslations("dashboard.shoutOut");

  const upload = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file || !releaseId) return;
    setBusy(true);
    setResult(null);
    const res = await importFans(file, releaseId);
    setBusy(false);
    if (res.error) {
      setResult({ ok: false, text: res.error });
      return;
    }
    const d = res.data;
    const notes = [
      d?.already_added ? t("import.already", { count: d.already_added }) : null,
      d?.missing_whatsapp ? t("import.noWhatsApp", { count: d.missing_whatsapp }) : null,
      d?.missing_email ? t("import.noEmail", { count: d.missing_email }) : null,
      d?.missing_name ? t("import.noName", { count: d.missing_name }) : null,
      d?.email_cannot_receive ? t("import.cannotReceive", { count: d.email_cannot_receive }) : null,
    ].filter(Boolean);
    setResult({
      ok: (d?.added ?? 0) > 0 || notes.length === 0,
      text: `${t("import.added", { count: d?.added ?? 0 })}${notes.length ? " " + notes.join(" · ") + "." : ""}`,
    });
    onDone();
  };

  return (
    <Sheet onClose={onClose} label={t("addFans")}>
      <div className="p-6">
        <p className="font-heading text-white uppercase text-base tracking-[0.12em]">{t("addFans")}</p>
        <p className="font-body text-white/55 text-sm mt-2">
          {t("import.intro")}
        </p>

        <div className="mt-4 rounded-2xl bg-[#0D0808] border border-white/[0.07] p-4">
          <p className="font-body text-white/80 text-sm font-semibold">{t("import.columns")}</p>
          <ul className="font-body text-white/60 text-sm mt-2 space-y-1">
            <li><span className="text-white">email</span>: {t("import.colEmail")}</li>
            <li><span className="text-white">whatsapp</span>: {t("import.colWhatsApp")}</li>
            <li><span className="text-white">name</span>: {t("import.colName")}</li>
          </ul>
          <button
            onClick={downloadFansTemplate}
            className="mt-3 inline-flex items-center gap-1.5 font-body text-[#ff5a4f] hover:text-[#ff7a70] text-sm font-medium"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M4 19h16" />
            </svg>
            {t("import.template")}
          </button>
        </div>

        <button
          onClick={() => fileRef.current?.click()}
          className="mt-5 w-full rounded-2xl border border-dashed border-white/20 hover:border-white/40 bg-[#0D0808] px-4 py-6 font-body text-white/70 text-sm text-center"
        >
          {fileName ?? t("import.chooseFile")}
          <span className="block text-white/35 text-xs mt-1">{t("import.fileHint")}</span>
        </button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)} />

        {releases.length === 0 ? (
          <p className="font-body text-[#ff6b6b] text-sm mt-4">{t("import.noRelease")}</p>
        ) : (
          <label className="block mt-4">
            <span className={fieldLabel}>{t("import.whichRelease")}</span>
            <select value={releaseId ?? ""} onChange={(e) => setReleaseId(Number(e.target.value))} className={selectField}>
              {releases.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.artist ? `${r.title} · ${r.artist}` : r.title}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="flex items-start gap-2.5 mt-4 cursor-pointer">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#C30100]" />
          <span className="font-body text-white/65 text-sm">{t("import.consent")}</span>
        </label>

        <button onClick={upload} disabled={!consent || !fileName || !releaseId || busy} className={`${redPill} mt-5`}>
          {busy ? t("adding") : t("addFans")}
        </button>
        {result && <p className={`font-body text-sm text-center mt-3 ${result.ok ? "text-[#25D366]" : "text-[#ff6b6b]"}`}>{result.text}</p>}
      </div>
    </Sheet>
  );
}

/* ── History ── */

function History({ data }: { data: ShoutOutOverview }) {
  const [tab, setTab] = useState<"sends" | "balance">("sends");
  const tr = useTranslations("dashboard.shoutOut");
  const format = useFormatter();

  return (
    <div className={`${panel} p-5 sm:p-7`}>
      <div className="flex gap-5 border-b border-white/[0.06] pb-3">
        {(["sends", "balance"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`font-heading uppercase text-[11px] tracking-[0.16em] ${tab === t ? "text-white" : "text-white/35 hover:text-white/60"}`}
          >
            {t === "sends" ? tr("history.sent") : tr("history.balance")}
          </button>
        ))}
      </div>

      {tab === "sends" ? (
        data.broadcasts.length === 0 ? (
          <p className="font-body text-white/40 text-sm mt-4">{tr("history.nothingSent")}</p>
        ) : (
          <ul className="mt-1 divide-y divide-white/[0.05]">
            {data.broadcasts.map((b) => (
              <li key={b.id} className="py-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-body text-white text-sm truncate">{b.subject}</p>
                  <p className="font-body text-white/40 text-xs mt-0.5">
                    {b.channel === "whatsapp" ? "WhatsApp · " : ""}
                    {b.type === "release_live" ? `${tr("history.releaseLive")} · ` : ""}
                    {statusText(b, tr)}
                  </p>
                </div>
                <p className="font-body text-white/60 text-xs shrink-0">
                  {b.charged_kobo - b.refunded_kobo === 0 ? tr("free") : naira(b.charged_kobo - b.refunded_kobo)}
                </p>
              </li>
            ))}
          </ul>
        )
      ) : data.ledger.length === 0 ? (
        <p className="font-body text-white/40 text-sm mt-4">{tr("history.noLedger")}</p>
      ) : (
        <ul className="mt-1 divide-y divide-white/[0.05]">
          {data.ledger.map((l) => (
            <li key={l.id} className="py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-body text-white text-sm truncate">{l.description}</p>
                <p className="font-body text-white/35 text-xs mt-0.5">{format.dateTime(new Date(l.created_at), { dateStyle: "medium", timeStyle: "short" })}</p>
              </div>
              <p className={`font-body text-sm shrink-0 ${l.amount_kobo >= 0 ? "text-[#25D366]" : "text-white/70"}`}>
                {l.amount_kobo >= 0 ? "+" : "−"}
                {naira(Math.abs(l.amount_kobo))}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function statusText(b: ShoutOutOverview["broadcasts"][number], t: ReturnType<typeof useTranslations>): string {
  switch (b.status) {
    case "awaiting_funds":
      return t("status.awaiting", { count: b.recipients_count });
    case "queued":
      if (b.scheduled_for && new Date(b.scheduled_for).getTime() > Date.now()) {
        const d = new Date(b.scheduled_for);
        const today = d.toDateString() === new Date().toDateString();
        const time = d.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });
        return t(today ? "status.goesOutToday" : "status.goesOutTomorrow", { time, count: b.recipients_count });
      }
      return t("status.sending", { count: b.recipients_count });
    case "sending":
      return t("status.sending", { count: b.recipients_count });
    case "sent":
      return `${t("status.sent", { count: b.sent_count })}${b.failed_count ? ` · ${t("status.notDelivered", { count: b.failed_count })}` : ""}`;
    default:
      return t("status.failed");
  }
}

/* ── Top up ── */

function TopupModal({
  minKobo,
  returningReference,
  onClose,
  onPaid,
}: {
  minKobo: number;
  /** Set when the artist is back from the payment page. */
  returningReference: string | null;
  onClose: () => void;
  onPaid: () => void;
}) {
  const [amount, setAmount] = useState("5000");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [topup, setTopup] = useState<ShoutOutTopup | null>(null);
  const [copied, setCopied] = useState(false);
  const reference = topup?.reference ?? returningReference;
  const t = useTranslations("dashboard.shoutOut");

  // Watch for the payment: the balance is credited by Bachs's webhook, not the redirect.
  useEffect(() => {
    if (!reference || topup?.status === "paid") return;
    const check = async () => {
      const res = await getTopup(reference);
      if (res.data) {
        setTopup(res.data);
        if (res.data.status === "paid") onPaid();
      }
    };
    const first = setTimeout(check, 500);
    const id = setInterval(check, 4000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [reference, topup?.status, onPaid]);

  const start = async () => {
    setBusy(true);
    setError(null);
    const res = await createTopup(Number(amount));
    if (res.error || !res.data) {
      setBusy(false);
      setError(res.errors?.amount?.[0] ?? res.error ?? t("somethingWrong"));
      return;
    }
    if (res.data.checkout_url) {
      window.location.href = res.data.checkout_url; // Bachs: card or bank transfer
      return;
    }
    setBusy(false);
    setTopup(res.data);
  };

  return (
    <Sheet onClose={onClose} label={t("topUp")}>
      <div className="p-6">
        <p className="font-heading text-white uppercase text-base tracking-[0.12em]">{t("topUp")}</p>

        {reference && !topup ? (
          <p className="font-body text-white/60 text-sm mt-5 flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            {t("topup.confirming")}
          </p>
        ) : !topup ? (
          <>
            <span className={`${fieldLabel} mt-5`}>{t("topup.amount")}</span>
            <input type="number" inputMode="numeric" min={minKobo / 100} value={amount} onChange={(e) => setAmount(e.target.value)} className={field} />
            <div className="flex gap-2 mt-3 flex-wrap">
              {[2000, 5000, 10000, 25000].map((v) => (
                <button
                  key={v}
                  onClick={() => setAmount(String(v))}
                  className={`font-body text-xs rounded-full border px-3.5 py-1.5 transition-colors ${
                    Number(amount) === v ? "border-[#C30100] text-white bg-[#2A0D0B]" : "border-white/10 text-white/60 hover:border-white/30"
                  }`}
                >
                  ₦{v.toLocaleString()}
                </button>
              ))}
            </div>
            {error && <p className="font-body text-[#ff6b6b] text-sm mt-3">{error}</p>}
            <button onClick={start} disabled={busy || Number(amount) * 100 < minKobo} className={`${redPill} mt-6`}>
              {busy ? t("topup.opening") : t("topup.pay", { amount: `₦${Number(amount || 0).toLocaleString()}` })}
            </button>
            <p className="font-body text-white/40 text-xs text-center mt-3">{t("topup.secure")}</p>
          </>
        ) : topup.status === "paid" ? (
          <div className="mt-6 text-center">
            <p className="font-heading text-[#25D366] text-2xl">{t("topup.added", { amount: naira(topup.amount_received_kobo) })}</p>
            <p className="font-body text-white/50 text-sm mt-2">{t("topup.ready")}</p>
            <button onClick={onClose} className={`${redPill} mt-6`}>
              {t("done")}
            </button>
          </div>
        ) : !topup.account_number ? (
          <div className="mt-5">
            <p className="font-body text-white/60 text-sm flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              {topup.status === "expired" ? t("topup.expired") : t("topup.confirming")}
            </p>
            <p className="font-body text-white/40 text-xs mt-2">
              {t("topup.transferDelay")}
            </p>
            {topup.checkout_url && topup.status === "pending" && (
              <a href={topup.checkout_url} className="block mt-4 font-body text-white/80 hover:text-white text-sm underline underline-offset-4 decoration-white/40">
                {t("topup.backToPayment")}
              </a>
            )}
          </div>
        ) : (
          <div className="mt-5">
            <p className="font-body text-white/60 text-sm">
              {t.rich("topup.transferTo", { amount: naira(topup.amount_requested_kobo), b: (c) => <span className="text-white font-semibold">{c}</span> })}
            </p>
            <div className="mt-3 rounded-2xl bg-[#0D0808] border border-white/[0.07] p-4">
              <p className="font-body text-white/45 text-xs">{topup.bank_name}</p>
              <div className="flex items-center justify-between gap-3 mt-1">
                <p className="font-heading text-white text-2xl tracking-wider">{topup.account_number}</p>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(topup.account_number ?? "");
                    setCopied(true);
                  }}
                  className="font-body text-[#ff5a4f] text-sm shrink-0"
                >
                  {copied ? t("copied") : t("copy")}
                </button>
              </div>
              <p className="font-body text-white/55 text-xs mt-1">{topup.account_name}</p>
            </div>
            <p className="font-body text-white/45 text-xs mt-3 flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              {t("topup.waiting")}
            </p>
          </div>
        )}
      </div>
    </Sheet>
  );
}

/* ── Bottom sheet on mobile, centred dialog on web ── */

function Sheet({ children, onClose, label, wide = false }: { children: React.ReactNode; onClose: () => void; label: string; wide?: boolean }) {
  const t = useTranslations("dashboard.shoutOut");
  return (
    <div
      className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={onClose}
    >
      <div
        className={`relative w-full ${wide ? "sm:max-w-xl" : "sm:max-w-md"} max-h-[92vh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-white/[0.08] bg-[#140C0C]`}
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-3 right-3 z-10 w-9 h-9 flex items-center justify-center text-white/45 hover:text-white" aria-label={t("close")}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
        <div className="overflow-y-auto flex flex-col flex-1">{children}</div>
      </div>
    </div>
  );
}

/** The official WhatsApp glyph. */
function WhatsAppLogo({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#25D366" aria-label="WhatsApp" role="img">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
    </svg>
  );
}

/* ── "Sent" popup: slides up, ticks, leaves by itself ── */

interface SentInfo {
  channel: "email" | "whatsapp";
  title: string;
  detail: string;
}

function Sending() {
  const t = useTranslations("dashboard.shoutOut");
  return (
    <span className="inline-flex items-center justify-center gap-2.5">
      <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" aria-hidden />
      {t("sending")}
    </span>
  );
}

function SentToast({ info, onDone }: { info: SentInfo; onDone: () => void }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const enter = setTimeout(() => setShown(true), 20);
    const leave = setTimeout(() => setShown(false), 4200);
    const done = setTimeout(onDone, 4600);
    return () => {
      clearTimeout(enter);
      clearTimeout(leave);
      clearTimeout(done);
    };
  }, [onDone]);

  const green = info.channel === "whatsapp" ? "#25D366" : "#22c55e";

  return (
    <div className="fixed inset-x-0 bottom-6 z-[80] flex justify-center px-4 pointer-events-none">
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-auto flex w-full max-w-sm items-center gap-3.5 rounded-2xl border border-white/[0.09] bg-[#1A1111]/95 px-4 py-3.5 shadow-[0_20px_60px_-10px_rgba(0,0,0,0.7)] backdrop-blur-md transition-all duration-300 ease-out ${
          shown ? "translate-y-0 opacity-100 scale-100" : "translate-y-5 opacity-0 scale-[0.97]"
        }`}
        onClick={() => setShown(false)}
      >
        <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full" style={{ backgroundColor: green }}>
          <span className="absolute inset-0 rounded-full animate-[so-ring_900ms_ease-out_1]" style={{ boxShadow: `0 0 0 0 ${green}` }} aria-hidden />
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" strokeDasharray="24" strokeDashoffset="24" className="animate-[so-tick_380ms_180ms_ease-out_forwards]" />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="font-body font-semibold text-white text-[15px]">{info.title}</p>
          <p className="font-body text-white/55 text-xs mt-0.5 truncate">{info.detail}</p>
        </div>
      </div>
      <style>{`
        @keyframes so-tick { to { stroke-dashoffset: 0; } }
        @keyframes so-ring { 0% { box-shadow: 0 0 0 0 ${green}aa; } 100% { box-shadow: 0 0 0 14px ${green}00; } }
        @keyframes so-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
      `}</style>
    </div>
  );
}

/** Naira big, kobo small, and the whole figure shrinks as it grows so it never spills out of its card. */
function BalanceAmount({ kobo }: { kobo: number }) {
  const whole = Math.floor(kobo / 100);
  const cents = kobo % 100;
  const nairaText = `₦${whole.toLocaleString("en-NG")}`;
  const size = nairaText.length > 9 ? "text-lg sm:text-xl" : nairaText.length > 6 ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl";

  return (
    <p className={`font-heading text-white ${size} mt-1 leading-tight whitespace-nowrap`}>
      {nairaText}
      {cents > 0 && <span className="text-white/45 text-base">.{String(cents).padStart(2, "0")}</span>}
    </p>
  );
}
