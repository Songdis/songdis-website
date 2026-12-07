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

function loadCover(url: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(null), 8000);
    img.crossOrigin = "anonymous";
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    img.src = url;
  });
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, dx: number, dy: number, dw: number, dh: number) {
  const scale = Math.max(dw / img.naturalWidth, dh / img.naturalHeight);
  const sw = dw / scale;
  const sh = dh / scale;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, dx, dy, dw, dh);
}

function blurred(img: HTMLImageElement): HTMLCanvasElement {
  const small = document.createElement("canvas");
  small.width = 108;
  small.height = 192;
  const sctx = small.getContext("2d");
  if (sctx) {
    sctx.imageSmoothingQuality = "high";
    drawCover(sctx, img, 0, 0, small.width, small.height);
  }
  return small;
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

  const song = [recap.top_tracks[0], recap.social?.tiktok_top, ...(recap.songs ?? [])].find((t) => t?.cover) ?? null;
  const cover = await loadCover(song?.cover);

  ctx.fillStyle = "#0E0808";
  ctx.fillRect(0, 0, W, H);
  if (cover) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(blurred(cover), -60, -60, W + 120, H + 120);
  }

  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, cover ? "rgba(195,1,0,0.55)" : "#C30100");
  bg.addColorStop(0.45, cover ? "rgba(74,4,4,0.68)" : "#4a0404");
  bg.addColorStop(1, cover ? "rgba(14,8,8,0.9)" : "#0E0808");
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
  if (recap.top_tracks[0] && !(cover && song === recap.top_tracks[0])) rows.push([h.t("card.topSong"), recap.top_tracks[0].title]);
  if (recap.top_countries[0]) rows.push([h.t("card.topCountry"), countryName(recap.top_countries[0].code, h.locale)]);
  const store = recap.platforms.find((p) => p.streams > 0);
  if (store) rows.push([h.t("card.topStore"), storeName(store.key, h.otherStores)]);
  if (recap.social && recap.social.tiktok_views > 0) rows.push([h.t("card.tiktok"), h.number(recap.social.tiktok_views)]);
  if (recap.releases.count > 0) rows.push([h.t("card.releases"), h.number(recap.releases.count)]);

  y += 110;
  const BAR = 150;
  const barTop = H - PAD - 30 - 96 - 40 - BAR;
  const limit = (cover && song ? barTop - 30 : H - PAD - 30 - 96 - 40) - (recap.rank_percent ? 120 : 0);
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

  if (cover && song) {
    const bx = PAD;
    const bw = inner;
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.beginPath();
    ctx.roundRect(bx, barTop, bw, BAR, 36);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2;
    ctx.stroke();

    const art = 110;
    const ax = rtl ? bx + bw - 20 - art : bx + 20;
    const ay = barTop + (BAR - art) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ax, ay, art, art, 18);
    ctx.clip();
    drawCover(ctx, cover, ax, ay, art, art);
    ctx.restore();

    const play = 64;
    const px = rtl ? bx + 24 : bx + bw - 24 - play;
    const py = barTop + (BAR - play) / 2 - 8;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(px + play / 2, py + play / 2, play / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#C30100";
    ctx.beginPath();
    ctx.moveTo(px + play * 0.4, py + play * 0.3);
    ctx.lineTo(px + play * 0.4, py + play * 0.7);
    ctx.lineTo(px + play * 0.72, py + play * 0.5);
    ctx.closePath();
    ctx.fill();

    const tx = rtl ? ax - 28 : ax + art + 28;
    const tw = bw - art - play - 20 - 24 - 28 * 2;
    ctx.textAlign = rtl ? "right" : "left";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 38px ${body}`;
    ctx.fillText(wrap(ctx, song.title, tw, 1)[0] ?? "", tx, barTop + 62);
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = `500 28px ${body}`;
    ctx.fillText(wrap(ctx, name, tw, 1)[0] ?? "", tx, barTop + 102);

    const lx = rtl ? tx - tw : tx;
    const ly = barTop + 124;
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath();
    ctx.roundRect(lx, ly, tw, 6, 3);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    const done = tw * 0.38;
    ctx.beginPath();
    ctx.roundRect(rtl ? lx + tw - done : lx, ly, done, 6, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(rtl ? lx + tw - done : lx + done, ly + 3, 9, 0, Math.PI * 2);
    ctx.fill();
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
