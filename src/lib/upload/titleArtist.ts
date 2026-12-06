export type TitleProblem = "featuring" | "artist";

const SEP = "[-–—:|~]";
const L = "(?<![\\p{L}\\p{N}])";
const R = "(?![\\p{L}\\p{N}])";

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function clean(s: string): string {
  return s.normalize("NFC").replace(/\s+/g, " ").trim();
}

function usableNames(names: (string | null | undefined)[]): string[] {
  return Array.from(new Set(names.map((n) => clean(n ?? "")).filter((n) => n.length >= 2)));
}

export function titleArtistProblem(title: string, names: (string | null | undefined)[]): TitleProblem | null {
  const t = clean(title ?? "");
  if (!t) return null;
  if (new RegExp(`${L}(feat|ft|featuring)${R}\\.?`, "iu").test(t)) return "featuring";

  for (const name of usableNames(names)) {
    if (t.toLowerCase() === name.toLowerCase()) continue;
    const n = `${L}${escape(name)}${R}`;
    const credit = [
      `^${n}\\s*${SEP}`,
      `${SEP}\\s*${n}$`,
      `[(\\[{][^)\\]}]*${n}[^)\\]}]*[)\\]}]`,
      `${L}(by|prod\\.?|produced by|with|vs\\.?|x|&)\\s+${n}`,
      `${n}\\s+(x|&|vs\\.?)\\s+`,
    ];
    if (credit.some((p) => new RegExp(p, "iu").test(t))) return "artist";
  }
  return null;
}

export function stripArtistFromTitle(title: string, names: (string | null | undefined)[]): string {
  let t = clean(title ?? "");
  for (const name of usableNames(names)) {
    const n = escape(name);
    t = t
      .replace(new RegExp(`^${n}${R}\\s*${SEP}\\s*`, "iu"), "")
      .replace(new RegExp(`\\s*${SEP}\\s*${L}${n}$`, "iu"), "");
  }
  t = t.replace(new RegExp(`\\s*[(\\[]\\s*${L}(feat|ft|featuring)${R}\\.?[^)\\]]*[)\\]]`, "iu"), "");
  t = t.replace(new RegExp(`\\s+${L}(feat|ft|featuring)${R}\\.?\\s.*$`, "iu"), "");
  return clean(t) || clean(title ?? "");
}
