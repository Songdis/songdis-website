import type { SoFarRecap } from "@/lib/api/soFar";
import { countryName, storeName } from "./labels";

type Helpers = {
  t: (key: string, values?: Record<string, string | number>) => string;
  number: (v: number) => string;
  locale: string;
  range: string;
  otherStores: string;
};

const W = 1080;
const H = 1920;
const PAD = 96;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let lastLine = kept[maxLines - 1];
    while (ctx.measureText(`${lastLine}…`).width > maxWidth && lastLine.length > 1) lastLine = lastLine.slice(0, -1);
    kept[maxLines - 1] = `${lastLine}…`;
    return kept;
  }
  return lines;
}

function fit(ctx: CanvasRenderingContext2D, text: string, family: string, max: number, min: number, width: number): number {
  let size = max;
  ctx.font = `700 ${size}px ${family}`;
  while (size > min && ctx.measureText(text).width > width) {
    size -= 4;
    ctx.font = `700 ${size}px ${family}`;
  }
  return size;
}

function loadLogo(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = "/images/logo.svg";
  });
}

export async function drawSoFarCard(recap: SoFarRecap, h: Helpers): Promise<Blob> {
  await document.fonts?.ready;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const rtl = document.documentElement.dir === "rtl";
  ctx.direction = rtl ? "rtl" : "ltr";
  const x = rtl ? W - PAD : PAD;
  ctx.textAlign = rtl ? "right" : "left";
  ctx.textBaseline = "alphabetic";
  const heading = '"Nulshock", "Montserrat", system-ui, sans-serif';
  const body = '"Montserrat", system-ui, sans-serif';
  const inner = W - PAD * 2;

  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, "#C30100");
  bg.addColorStop(0.45, "#4a0404");
  bg.addColorStop(1, "#0E0808");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.85, H * 0.12, 0, W * 0.85, H * 0.12, 600);
  glow.addColorStop(0, "rgba(255,255,255,0.18)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  let y = PAD + 40;
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = `600 34px ${body}`;
  ctx.fillText(h.t("title").toUpperCase(), x, y);
  y += 52;
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = `500 32px ${body}`;
  ctx.fillText(h.range, x, y);

  y += 150;
  ctx.fillStyle = "#FFFFFF";
  const name = recap.artist.name ?? "";
  const nameSize = fit(ctx, name, heading, 120, 64, inner);
  ctx.font = `700 ${nameSize}px ${heading}`;
  for (const line of wrap(ctx, name, inner, 2)) {
    ctx.fillText(line, x, y);
    y += nameSize * 1.1;
  }

  y += 80;
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = `600 34px ${body}`;
  ctx.fillText(h.t("card.streams").toUpperCase(), x, y);
  y += 150;
  ctx.fillStyle = "#FFFFFF";
  const streams = h.number(recap.streams);
  const streamSize = fit(ctx, streams, heading, 170, 90, inner);
  ctx.font = `700 ${streamSize}px ${heading}`;
  ctx.fillText(streams, x, y);

  const rows: [string, string][] = [];
  if (recap.top_tracks[0]) rows.push([h.t("card.topSong"), recap.top_tracks[0].title]);
  if (recap.top_countries[0]) rows.push([h.t("card.topCountry"), countryName(recap.top_countries[0].code, h.locale)]);
  const store = recap.platforms.find((p) => p.streams > 0);
  if (store) rows.push([h.t("card.topStore"), storeName(store.key, h.otherStores)]);
  if (recap.social && recap.social.tiktok_views > 0) rows.push([h.t("card.tiktok"), h.number(recap.social.tiktok_views)]);
  if (recap.releases.count > 0) rows.push([h.t("card.releases"), h.number(recap.releases.count)]);

  y += 110;
  const limit = H - PAD - 30 - 96 - 40 - (recap.rank_percent ? 120 : 0);
  for (const [label, value] of rows) {
    if (y + 100 > limit) break;
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.fillRect(PAD, y - 40, inner, 2);
    y += 40;
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = `600 30px ${body}`;
    ctx.fillText(label.toUpperCase(), x, y);
    y += 64;
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 52px ${body}`;
    for (const line of wrap(ctx, value, inner, 1)) ctx.fillText(line, x, y);
    y += 80;
  }

  if (recap.rank_percent) {
    const label = h.t("card.rank", { percent: recap.rank_percent });
    ctx.font = `700 40px ${body}`;
    const w = Math.min(inner, ctx.measureText(label).width + 80);
    const bx = rtl ? W - PAD - w : PAD;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(bx, y - 10, w, 90, 45);
    ctx.fill();
    ctx.fillStyle = "#C30100";
    ctx.textAlign = "center";
    ctx.fillText(label, bx + w / 2, y + 48);
    ctx.textAlign = rtl ? "right" : "left";
  }

  ctx.textAlign = "center";
  const logo = await loadLogo();
  if (logo) {
    const lh = 96;
    const lw = (logo.naturalWidth / logo.naturalHeight) * lh || lh * 2.77;
    ctx.drawImage(logo, (W - lw) / 2, H - PAD - 30 - lh + 20, lw, lh);
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.font = `700 44px ${heading}`;
    ctx.fillText("SONGDIS", W / 2, H - PAD - 30);
  }
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = `500 28px ${body}`;
  ctx.fillText("songdis.com", W / 2, H - PAD + 16);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No image"))), "image/png"));
}
