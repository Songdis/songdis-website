const SECTIONS = String.raw`pre[\s-]*chorus|post[\s-]*chorus|chorus|hook|verse|bridge|intro|outro|refrain|interlude|breakdown|drop|skit|instrumental|ad[\s-]*libs?|spoken|vamp`;

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{1F1E6}-\u{1F1FF}\u{FE0E}\u{FE0F}\u{200D}\u{20E3}\u{E0020}-\u{E007F}]/gu;
const BRACKETED = new RegExp(String.raw`^[\[\(\{]\s*(?:${SECTIONS})\b[^\]\)\}]*[\]\)\}]\s*(?:(?:x|×)\s?\d+)?$`, "iu");
const BARE = new RegExp(String.raw`^(?:${SECTIONS})\s*\d*\s*(?:(?:x|×)\s?\d+)?\s*:?\s*$`, "iu");
const NAMED = new RegExp(String.raw`^(?:${SECTIONS})\s*\d*\s*[:\-–]\s*[\p{L}\p{N} .&'’,]{1,40}$`, "iu");
const LONG = new RegExp(String.raw`^(?:${SECTIONS})\s*\d*\s*[:\-–]\s*\S+(?:\s+\S+){4,}`, "iu");
const REPEAT = new RegExp(String.raw`^repeat(?:\s+(?:the\s+)?(?:${SECTIONS}))?(?:\s*(?:x|×)\s?\d+)?\s*:?$`, "iu");

function isLabel(line: string): boolean {
  if (!line) return false;
  return BRACKETED.test(line) || BARE.test(line) || (NAMED.test(line) && !LONG.test(line)) || REPEAT.test(line);
}

export function cleanLyrics(input: string): string {
  const lines: string[] = [];
  for (const raw of input.replace(/\r\n?/g, "\n").replace(EMOJI, "").split("\n")) {
    let line = raw.replace(/[ \t]+/g, " ").trim();
    if (isLabel(line)) continue;
    line = line
      .replace(/\s*[\[\(\{]\s*(?:x|×|\*)\s*\d+\s*[\]\)\}]\s*$/iu, "")
      .replace(/\s*[\[\(\{]\s*\d+\s*(?:x|×)\s*[\]\)\}]\s*$/iu, "")
      .replace(/\s+(?:x|×|\*)\s?\d+\s*$/iu, "")
      .replace(/\s+\d+\s?(?:x|×)\s*$/iu, "")
      .replace(/\s*[\[\(\{]\s*repeat(?:\s+\w+){0,2}\s*[\]\)\}]\s*$/iu, "")
      .trim();
    if (/^(?:x|×|\*)?\s*\d+\s*(?:x|×)?$/iu.test(line) && /x|×|\*/iu.test(line)) continue;
    lines.push(line);
  }
  return lines.join("\n").trim().replace(/\n{3,}/g, "\n\n");
}
