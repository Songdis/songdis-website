export const LOCALE_COOKIE = "SONGDIS_LOCALE";

export const DEFAULT_LOCALE = "en";

export const LOCALES = [
  { code: "en", name: "English", english: "English" },
  { code: "yo", name: "Yorùbá", english: "Yoruba", beta: true },
  { code: "ig", name: "Igbo", english: "Igbo", beta: true },
  { code: "ha", name: "Hausa", english: "Hausa", beta: true },
  { code: "pcm", name: "Naijá", english: "Nigerian Pidgin", beta: true },
  { code: "fr", name: "Français", english: "French" },
  { code: "es", name: "Español", english: "Spanish" },
  { code: "pt", name: "Português", english: "Portuguese" },
  { code: "sw", name: "Kiswahili", english: "Swahili", beta: true },
  { code: "ar", name: "العربية", english: "Arabic", rtl: true },
  { code: "zh", name: "简体中文", english: "Chinese (Simplified)" },
] as const satisfies ReadonlyArray<{ code: string; name: string; english: string; beta?: boolean; rtl?: boolean }>;

export type Locale = (typeof LOCALES)[number]["code"];

const CODES = new Set<string>(LOCALES.map((l) => l.code));

export function isLocale(value: string | undefined | null): value is Locale {
  return !!value && CODES.has(value);
}

export function isRtl(locale: string): boolean {
  return LOCALES.some((l) => l.code === locale && "rtl" in l && l.rtl);
}

export function localeFromAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null;
  const ranked = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      return { tag, q: q ? Number(q.trim().slice(2)) || 0 : 1 };
    })
    .filter((x) => x.tag)
    .sort((a, b) => b.q - a.q);

  for (const { tag } of ranked) {
    if (isLocale(tag)) return tag;
    const primary = tag.split("-")[0];
    if (isLocale(primary)) return primary;
  }
  return null;
}
