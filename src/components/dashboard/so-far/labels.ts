const STORES: Record<string, string> = {
  spotify_event: "Spotify",
  spotify_aggregated: "Spotify",
  apple: "Apple Music",
  amazon: "Amazon Music",
  deezer: "Deezer",
  pandora: "Pandora",
  youtube_art_tracks: "YouTube Music",
};

export function storeName(key: string, other: string): string {
  return STORES[key] ?? other;
}

const SOCIAL: Record<string, string> = {
  tiktok: "TikTok",
  meta: "Instagram & Facebook",
  youtube: "YouTube",
  snapchat: "Snapchat",
};

export function socialName(key: string, other: string): string {
  return SOCIAL[key] ?? other;
}

export function countryName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale, "en"], { type: "region" }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

export function flag(code: string): string {
  const cc = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return "";
  return String.fromCodePoint(...Array.from(cc).map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
