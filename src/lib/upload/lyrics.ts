const SECTIONS = String.raw`pre[\s-]*chorus|post[\s-]*chorus|chorus|hook|verse|bridge|intro|outro|refrain|interlude|breakdown|drop|skit|instrumental|ad[\s-]*libs?|spoken|vamp`;

const MAX_REPEAT = 8;
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{1F1E6}-\u{1F1FF}\u{FE0E}\u{FE0F}\u{200D}\u{20E3}\u{E0020}-\u{E007F}]/gu;
const BRACKETED = new RegExp(String.raw`^[\[\(\{]\s*(?:${SECTIONS})\b[^\]\)\}]*[\]\)\}]\s*(?:(?:x|×)\s?\d+)?$`, "iu");
const BARE = new RegExp(String.raw`^(?:${SECTIONS})\s*\d*\s*(?:(?:x|×)\s?\d+)?\s*:?\s*$`, "iu");
const NAMED = new RegExp(String.raw`^(?:${SECTIONS})\s*\d*\s*[:\-–]\s*[\p{L}\p{N} .&'’,]{1,40}$`, "iu");
const LONG = new RegExp(String.raw`^(?:${SECTIONS})\s*\d*\s*[:\-–]\s*\S+(?:\s+\S+){4,}`, "iu");
const REPEAT = new RegExp(String.raw`^repeat(?:\s+(?:the\s+)?(?:${SECTIONS}))?(?:\s*(?:x|×)\s?\d+)?\s*:?$`, "iu");
const NAME = new RegExp(String.raw`(${SECTIONS})(?:\s*(\d+)\b(?!\s?(?:x|×)))?`, "iu");
const ALONE = /^[\[\(\{]?\s*(?:(?:x|×|\*)\s*(\d+)|(\d+)\s*(?:x|×))\s*[\]\)\}]?$/iu;
const INLINE = [
  /\s*[\[\(\{]\s*(?:x|×|\*)\s*(\d+)\s*[\]\)\}]\s*$/iu,
  /\s*[\[\(\{]\s*(\d+)\s*(?:x|×)\s*[\]\)\}]\s*$/iu,
  /\s+(?:x|×|\*)\s?(\d+)\s*$/iu,
  /\s+(\d+)\s?(?:x|×)\s*$/iu,
];
const INLINE_REPEAT = /\s*[\[\(\{]\s*repeat(?:\s+\w+){0,2}\s*[\]\)\}]\s*$/iu;

function isLabel(line: string): boolean {
  if (!line) return false;
  return BRACKETED.test(line) || BARE.test(line) || (NAMED.test(line) && !LONG.test(line)) || REPEAT.test(line);
}

const cap = (n: number) => Math.max(1, Math.min(MAX_REPEAT, n));

function times(line: string): number {
  const m = line.match(/(?:x|×)\s?(\d+)\b|\b(\d+)\s?(?:x|×)(?!\p{L})/iu);
  return m ? cap(Number(m[1] ?? m[2])) : 1;
}

function sectionName(line: string): string | null {
  const m = line.match(NAME);
  if (!m) return null;
  return (m[1].toLowerCase().replace(/[\s-]+/g, " ") + (m[2] ? ` ${m[2]}` : "")).trim();
}

function saved(stored: Map<string, string[]>, name: string | null): string[] {
  if (!name) return [];
  return stored.get(name) ?? (name === "chorus" ? stored.get("hook") : name === "hook" ? stored.get("chorus") : undefined) ?? [];
}

interface Open { name: string | null; times: number; start: number }

export function cleanLyrics(input: string): string {
  const out: string[] = [];
  const stored = new Map<string, string[]>();
  const state: { open: Open | null } = { open: null };

  const finish = () => {
    const open = state.open;
    if (!open) return;
    const stanza = out.slice(open.start);
    if (stanza.length === 0) {
      const s = saved(stored, open.name);
      for (let i = 0; i < open.times && s.length; i++) out.push(...s);
    } else {
      if (open.name && !stored.has(open.name)) stored.set(open.name, stanza);
      for (let i = 1; i < open.times; i++) out.push(...stanza);
    }
    state.open = null;
  };

  for (const raw of input.replace(/\r\n?/g, "\n").replace(EMOJI, "").split("\n")) {
    let line = raw.replace(/[ \t]+/g, " ").trim();

    if (line === "") {
      finish();
      out.push("");
      continue;
    }

    if (isLabel(line)) {
      finish();
      const n = times(line);
      if (/^repeat\b/iu.test(line)) {
        const s = saved(stored, sectionName(line) ?? "chorus");
        for (let i = 0; i < n && s.length; i++) out.push(...s);
        continue;
      }
      if (out.length && out[out.length - 1] !== "") out.push("");
      state.open = { name: sectionName(line), times: n, start: out.length };
      continue;
    }

    const alone = line.match(ALONE);
    if (alone) {
      const n = cap(Number(alone[1] ?? alone[2]));
      let from = state.open?.start ?? 0;
      for (let i = out.length - 1; i >= from; i--) {
        if (out[i] === "") { from = i + 1; break; }
      }
      const stanza = out.slice(from);
      for (let i = 1; i < n && stanza.length; i++) out.push(...stanza);
      continue;
    }

    let n = 1;
    for (const re of INLINE) {
      const m = line.match(re);
      if (m) {
        n = cap(Number(m[1]));
        line = line.replace(re, "");
        break;
      }
    }
    line = line.replace(INLINE_REPEAT, "").trim();
    for (let i = 0; i < n && line; i++) out.push(line);
  }
  finish();

  return out.join("\n").trim().replace(/\n{3,}/g, "\n\n");
}

export interface LyricsIssues { labels: number; repeats: number; emojis: number }

export function lyricsIssues(input: string): LyricsIssues {
  const issues: LyricsIssues = { labels: 0, repeats: 0, emojis: 0 };
  for (const raw of input.replace(/\r\n?/g, "\n").split("\n")) {
    if (raw.replace(/[\u{FE0E}\u{FE0F}\u{200D}]/gu, "").match(EMOJI)) issues.emojis++;
    const line = raw.replace(EMOJI, "").replace(/[ \t]+/g, " ").trim();
    if (!line) continue;
    if (isLabel(line)) issues.labels++;
    else if (ALONE.test(line) || INLINE.some((re) => re.test(line)) || INLINE_REPEAT.test(line)) issues.repeats++;
  }
  return issues;
}
