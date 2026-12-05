import { DEFAULT_LOCALE, LOCALES, LOCALE_COOKIE, isLocale, type Locale } from "@/i18n/config";

export function cookieLocale(): Locale | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`));
  const value = match ? decodeURIComponent(match[1]) : null;
  return isLocale(value) ? value : null;
}

export function saveLocaleCookie(code: string) {
  document.cookie = `${LOCALE_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
}

export function patchCachedUserLocale(code: string) {
  try {
    const raw = sessionStorage.getItem("songdis_user");
    if (!raw) return;
    const user = JSON.parse(raw);
    sessionStorage.setItem("songdis_user", JSON.stringify({ ...user, locale: code }));
  } catch {}
}

export function replyLanguageHint(locale: string): string {
  if (locale === DEFAULT_LOCALE) return "";
  const entry = LOCALES.find((l) => l.code === locale);
  return entry ? ` Reply in ${entry.english}.` : "";
}
