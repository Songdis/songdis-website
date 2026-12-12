// "use client";

// import type { ReleaseType } from "../UploadModal";
// import { StepHeader } from "../UploadModal";

// const TYPES: {
//   id: ReleaseType;
//   label: string;
//   description: string;
//   icon: React.ReactNode;
// }[] = [
//   {
//     id: "single",
//     label: "Single",
//     description: "1 track. Perfect for momentum between albums or testing new sounds.",
//     icon: <SingleIcon />,
//   },
//   {
//     id: "album",
//     label: "Album/EP",
//     description: "7+ tracks. A full artistic statement for established artists.",
//     icon: <AlbumIcon />,
//   },
//   {
//     id: "mixtape",
//     label: "Mixtape",
//     description: "Free-form collection. Great for building buzz and loyalty.",
//     icon: <MixtapeIcon />,
//   },
// ];

// interface Props {
//   selected: ReleaseType | null;
//   onSelect: (t: ReleaseType) => void;
//   onContinue: () => void;
// }

// export default function SelectUploadType({ selected, onSelect, onContinue }: Props) {
//   return (
//     <div className="p-8">
//       <StepHeader
//         title="Select Upload Type"
//         subtitle="What kind of release are you creating?"
//       />

//       {/* MOB-011: stack on screens < 400px, horizontal above */}
//       <div className="grid grid-cols-1 xs:grid-cols-3 sm:grid-cols-3 gap-3 sm:gap-4 mb-6">
//         {TYPES.map((t) => {
//           const isSelected = selected === t.id;
//           return (
//             <button
//               key={t.id}
//               onClick={() => onSelect(t.id)}
//               className={[
//                 "flex flex-col items-center text-center p-4 sm:p-6 rounded-xl border transition-all duration-200 focus-visible:outline-none",
//                 isSelected
//                   ? "border-[#C30100] bg-[#C30100]/10"
//                   : "border-white/[0.08] bg-white/[0.03] hover:border-white/20",
//               ].join(" ")}
//             >
//               <div className={[
//                 "w-14 h-14 rounded-full flex items-center justify-center mb-4 transition-colors",
//                 isSelected ? "bg-[#C30100]/30 text-[#C30100]" : "bg-white/10 text-white/40",
//               ].join(" ")}>
//                 {t.icon}
//               </div>
//               <p className="font-body text-white text-sm font-medium mb-2">{t.label}</p>
//               <p className="font-body text-white/40 text-xs leading-relaxed">{t.description}</p>
//             </button>
//           );
//         })}
//       </div>

//       {/* Supported formats */}
//       <p className="font-body text-white/30 text-xs text-center mb-6">
//         Supported: MP3, WAV, FLAC, M4A, OGG &nbsp;·&nbsp; Max 250MB
//       </p>

//       {/* Ayo tip */}
//       <div className="flex items-start gap-3 rounded-xl border border-[#C30100]/20 bg-[#C30100]/5 px-4 py-4 mb-8">
//         <div className="w-8 h-8 rounded-full bg-[#C30100]/20 flex items-center justify-center shrink-0 mt-0.5">
//           <AyoIcon />
//         </div>
//         <div>
//           <p className="font-body text-[#C30100] text-xs font-semibold mb-0.5">Ayo AI · Ayo on Singles</p>
//           <p className="font-body text-white/60 text-xs leading-relaxed">
//             Singles are ideal for your stage. They build algorithmic momentum faster than EPs. Release consistently, one single every 4–6 weeks is the sweet spot for Afrobeats right now
//           </p>
//         </div>
//       </div>

//       {/* Continue */}
//       <button
//         onClick={onContinue}
//         disabled={!selected}
//         className="w-full font-heading text-white uppercase text-xs tracking-widest rounded-full border border-[#C30100] py-4 hover:bg-[#C30100] transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed"
//       >
//         Continue
//       </button>
//     </div>
//   );
// }

// function SingleIcon() { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 9V3M15 12h6M12 15v6M9 12H3"/></svg>; }
// function AlbumIcon() { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>; }
// function MixtapeIcon() { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2"/><circle cx="9" cy="13" r="2"/><circle cx="15" cy="13" r="2"/><path d="M11 13h2"/></svg>; }
// function AyoIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="#C30100"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>; }



"use client";

import { useState, useEffect } from "react";
import type { ReleaseType } from "../UploadModal";
import { StepHeader } from "../UploadModal";
import { chat } from "@/lib/api/ayo";
import { useLocale, useTranslations } from "next-intl";
import { replyLanguageHint } from "@/lib/locale";
import { getAyoWhatsApp, type AyoWhatsAppStatus } from "@/lib/api/ayoWhatsApp";

const TYPES: {
  id: ReleaseType;
  icon: React.ReactNode;
}[] = [
  { id: "single", icon: <SingleIcon /> },
  { id: "album", icon: <AlbumIcon /> },
  { id: "mixtape", icon: <MixtapeIcon /> },
];

interface Props {
  selected: ReleaseType | null;
  onSelect: (t: ReleaseType) => void;
  onContinue: () => void;
}

export default function SelectUploadType({ selected, onSelect, onContinue }: Props) {
  const [ayoTip, setAyoTip] = useState<string>("");
  const [ayoLoading, setAyoLoading] = useState(true);
  const [whatsapp, setWhatsapp] = useState<AyoWhatsAppStatus | null>(null);
  const t = useTranslations("dashboard.upload.selectType");
  const locale = useLocale();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await chat([
          { role: "user", content: "Based on my profile, release history, and streaming data, what upload type (Single, Album/EP, or Mixtape) do you recommend for me right now and why? Keep your response to 2-3 sentences max. Be specific to my situation." + replyLanguageHint(locale) },
        ]);
        if (!cancelled && res.data?.reply) {
          setAyoTip(res.data.reply);
        }
      } catch {
        // use fallback
      } finally {
        if (!cancelled) setAyoLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [locale]);

  useEffect(() => {
    getAyoWhatsApp().then((res) => setWhatsapp(res.data ?? null)).catch(() => setWhatsapp(null));
  }, []);

  const whatsappLink = whatsapp?.linked && whatsapp.bot_number
    ? `https://wa.me/${whatsapp.bot_number.replace(/\D/g, "")}?text=RELEASE`
    : "/dashboard/ayo";

  return (
    <div className="p-4 sm:p-8">
      <StepHeader
        title={t("title")}
        subtitle={t("subtitle")}
      />

      {/* Stack one per row on mobile/tablet, three across from sm up */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6">
        {TYPES.map((type) => {
          const isSelected = selected === type.id;
          return (
            <button
              key={type.id}
              onClick={() => onSelect(type.id)}
              className={[
                "flex sm:flex-col items-center sm:text-center text-start gap-4 sm:gap-0 p-4 sm:p-6 rounded-xl border transition-all duration-200 focus-visible:outline-none",
                isSelected
                  ? "border-[#C30100] bg-[#C30100]/10"
                  : "border-white/[0.08] bg-white/[0.03] hover:border-white/20",
              ].join(" ")}
            >
              <div className={[
                "w-14 h-14 rounded-full flex items-center justify-center shrink-0 sm:mb-4 transition-colors",
                isSelected ? "bg-[#C30100]/30 text-[#C30100]" : "bg-white/10 text-white/40",
              ].join(" ")}>
                {type.icon}
              </div>
              <div className="min-w-0">
                <p className="font-body text-white text-sm font-medium mb-1 sm:mb-2">{t(`types.${type.id}.label`)}</p>
                <p className="font-body text-white/40 text-xs leading-relaxed">{t(`types.${type.id}.description`)}</p>
              </div>
            </button>
          );
        })}
      </div>

      {whatsapp?.available && (
        <a
          href={whatsappLink}
          target={whatsapp.linked ? "_blank" : undefined}
          rel={whatsapp.linked ? "noopener noreferrer" : undefined}
          className="flex items-center gap-4 rounded-xl border border-[#25D366]/30 bg-[#25D366]/[0.06] hover:border-[#25D366]/60 hover:bg-[#25D366]/10 transition-all duration-200 p-4 mb-6"
        >
          <div className="w-12 h-12 rounded-full bg-[#25D366]/20 text-[#25D366] flex items-center justify-center shrink-0">
            <WhatsAppIcon />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-body text-white text-sm font-medium mb-0.5">{t("whatsappTitle")}</p>
            <p className="font-body text-white/50 text-xs leading-relaxed">{t("whatsappText")}</p>
          </div>
          <span className="hidden sm:inline-flex shrink-0 items-center rounded-full bg-[#25D366] text-black text-xs font-semibold px-4 py-2">
            {whatsapp.linked ? t("whatsappOpen") : t("whatsappConnect")}
          </span>
        </a>
      )}

      {/* Supported formats */}
      <p className="font-body text-white/30 text-xs text-center mb-6">
        {t("supported")}
      </p>

      {/* Ayo tip */}
      <div className="flex items-start gap-3 rounded-xl border border-[#C30100]/20 bg-[#C30100]/5 px-4 py-4 mb-8">
        <div className="w-8 h-8 rounded-full shrink-0 mt-0.5 overflow-hidden">
          <img src="/images/ayo.svg" alt="" className="w-full h-full object-contain" />
        </div>
        <div className="min-w-0">
          <p className="font-body text-[#C30100] text-xs font-semibold mb-0.5">{t("ayoTitle")}</p>
          {ayoLoading ? (
            <div className="space-y-1.5">
              <div className="h-2.5 bg-white/10 rounded-full w-full animate-pulse" />
              <div className="h-2.5 bg-white/10 rounded-full w-4/5 animate-pulse" />
            </div>
          ) : (
            <p className="font-body text-white/60 text-xs leading-relaxed">
              {ayoTip || t("fallbackTip")}
            </p>
          )}
        </div>
      </div>

      {/* Continue */}
      <button
        onClick={onContinue}
        disabled={!selected}
        className="w-full font-heading text-white uppercase text-xs tracking-widest rounded-full border border-[#C30100] py-4 hover:bg-[#C30100] transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {t("continue")}
      </button>
    </div>
  );
}

function SingleIcon() { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 9V3M15 12h6M12 15v6M9 12H3"/></svg>; }
function AlbumIcon() { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>; }
function MixtapeIcon() { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2"/><circle cx="9" cy="13" r="2"/><circle cx="15" cy="13" r="2"/><path d="M11 13h2"/></svg>; }
function WhatsAppIcon() { return <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.5h-.01a9.4 9.4 0 01-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.42 9.42 0 01-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.99 6.67 2.77a9.38 9.38 0 012.76 6.68c0 5.2-4.24 9.43-9.45 9.43zm8.04-17.47A11.3 11.3 0 0012.05.7C5.79.7.7 5.78.7 12.04c0 2 .52 3.95 1.52 5.67L.6 23.6l6.03-1.58a11.3 11.3 0 005.42 1.38h.01c6.25 0 11.34-5.09 11.34-11.35 0-3.03-1.18-5.88-3.32-8.02z"/></svg>; }
