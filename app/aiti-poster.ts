import { CONCEPT_BY_KEY, LAYERS, localizedName, type Lang } from "./cognition-model";
import { TOTAL_STARS, type AitiReading } from "./aiti";
import { BADGE_COPY, LINE_COPY, RANK_COPY, RARITY_COPY, STYLE_COPY } from "./archetype-copy";
import { sigilMarkup } from "./aiti-sigil";
import { chartGeometry, legPath } from "./constellation-card";
import type { PersonalRoute } from "./personal-route";

// The result as a 1080 × 1440 image the visitor saves or shares. Drawn on a
// canvas in the browser: the sigil and the star chart go in as SVG images,
// the words as canvas text. Nothing leaves the device until the visitor sends
// the file somewhere themselves.

const W = 1080;
const H = 1440;
const PAD = 96;
const SERIF = `"Iowan Old Style", "Palatino Linotype", Palatino, "Songti SC", "Noto Serif SC", Georgia, serif`;
const SANS = `Inter, "PingFang SC", "Microsoft YaHei", -apple-system, "Segoe UI", sans-serif`;
const MONO = `ui-monospace, SFMono-Regular, Menlo, monospace`;

const COPY = {
  zh: {
    eyebrow: "AITI · 我的 AI 星图",
    rarity: (word: string) => `${word}组合`,
    because: "因为我写了",
    stats: (lit: number, total: number, from: number, to: number) =>
      `点亮 ${lit} / ${total} 颗星 · ` + (from === to ? `停在第 ${from} 层` : `第 ${from} → ${to} 层`),
    invite: "你做过的事，在星图的哪里？",
    cta: "测测你的 AITI",
    file: "我的AITI",
  },
  en: {
    eyebrow: "AITI · My AI star chart",
    rarity: (word: string) => `${word} combination`,
    because: "Because I wrote",
    stats: (lit: number, total: number, from: number, to: number) =>
      `${lit} / ${total} stars lit · ` + (from === to ? `layer ${from}` : `layers ${from} → ${to}`),
    invite: "Where does what you've done sit among the stars?",
    cta: "Find your AITI",
    file: "my-AITI",
  },
} as const;

function chartSvg(route: PersonalRoute, language: Lang) {
  const { points, fromLayer, toLayer, ringRadius } = chartGeometry(route, language);
  const rings = LAYERS.filter((layer) => layer.id >= fromLayer && layer.id <= toLayer)
    .map((layer) => `<circle r="${ringRadius(layer.id)}" fill="none" stroke="${layer.color}" stroke-width=".05" opacity=".35"/>`).join("");
  const legs = points.slice(1).map((point, index) =>
    `<path d="M ${points[index].x.toFixed(2)} ${points[index].y.toFixed(2)} ${legPath(points[index], point, ringRadius)}" fill="none" stroke="#f2c47e" stroke-width=".09" stroke-linecap="round" opacity=".85"/>`).join("");
  const stars = points.map((point, index) => {
    const end = index === 0 || index === points.length - 1;
    return `<circle cx="${point.x}" cy="${point.y}" r="${end ? 0.9 : 0.6}" fill="${point.color}" opacity=".22"/>`
      + `<circle cx="${point.x}" cy="${point.y}" r="${end ? 0.4 : 0.27}" fill="${point.color}"${end ? ` stroke="#fff6e2" stroke-width=".08"` : ""}/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-11 -11 22 22" width="880" height="880">`
    + `<circle r="1.1" fill="#fff6e2" opacity=".12"/>${rings}${legs}${stars}</svg>`;
}

function loadSvg(markup: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(markup);
  });
}

// Breaks text into lines that fit `width`. CJK breaks anywhere; Latin breaks
// at spaces.
function wrap(context: CanvasRenderingContext2D, text: string, width: number, maxLines: number) {
  const tokens = text.match(/[　-鿿＀-￯]|[^\s　-鿿＀-￯]+|\s+/g) ?? [];
  const lines: string[] = [];
  let line = "";
  for (const token of tokens) {
    const next = line + token;
    if (context.measureText(next).width > width && line.trim()) {
      lines.push(line.trim());
      line = token.trimStart();
    } else {
      line = next;
    }
  }
  if (line.trim()) lines.push(line.trim());
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/.$/u, "…");
  }
  return lines;
}

function starfield(context: CanvasRenderingContext2D, seed: number) {
  let state = seed || 1;
  const random = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  for (let index = 0; index < 260; index += 1) {
    const size = random() < 0.92 ? random() * 1.4 + 0.3 : random() * 2.2 + 1.2;
    context.globalAlpha = random() * 0.55 + 0.12;
    context.fillStyle = random() < 0.2 ? "#f2c47e" : "#dfe9ff";
    context.beginPath();
    context.arc(random() * W, random() * H, size, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
}

export async function renderPoster(route: PersonalRoute, reading: AitiReading, language: Lang, url: string) {
  const copy = COPY[language];
  const { rank, style, rarity, badges } = reading.archetype;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");
  await document.fonts?.ready;

  // Deep space with a warm glow behind the chart.
  context.fillStyle = "#04060c";
  context.fillRect(0, 0, W, H);
  const glow = context.createRadialGradient(W / 2, 430, 30, W / 2, 430, 620);
  glow.addColorStop(0, "rgba(242, 196, 126, .17)");
  glow.addColorStop(0.45, "rgba(80, 110, 180, .08)");
  glow.addColorStop(1, "rgba(4, 6, 12, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, W, H);
  starfield(context, route.stations.reduce((sum, station) => sum + station.key.length * 31, 7));

  const [chart, sigil] = await Promise.all([
    loadSvg(chartSvg(route, language)),
    loadSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100" width="400" height="400">${sigilMarkup(rank, style)}</svg>`),
  ]);

  // Frame and header: what this is, and how much of the sky it covers.
  context.strokeStyle = "rgba(242, 196, 126, .28)";
  context.lineWidth = 2;
  context.strokeRect(40, 40, W - 80, H - 80);
  context.textBaseline = "alphabetic";
  context.fillStyle = "#b9d3ff";
  context.font = `600 24px ${SANS}`;
  context.fillText(copy.eyebrow.toUpperCase(), PAD, 130);
  context.font = `500 22px ${MONO}`;
  context.fillStyle = "#9fb0c4";
  context.textAlign = "right";
  context.fillText(copy.stats(reading.lit, TOTAL_STARS, reading.fromLayer, reading.toLayer), W - PAD, 130);
  context.textAlign = "left";

  // The visitor's own sky, as the picture.
  const chartSize = 540;
  context.drawImage(chart, (W - chartSize) / 2, 160, chartSize, chartSize);

  // The type: sigil and name on one line, shrunk to fit long English names.
  const top = 740;
  context.drawImage(sigil, PAD - 10, top, 136, 136);
  const nameText = RANK_COPY[rank][language] + " · " + STYLE_COPY[style][language];
  const nameX = PAD + 150;
  let titleSize = language === "zh" ? 100 : 84;
  context.font = `600 ${titleSize}px ${SERIF}`;
  while (context.measureText(nameText).width > W - PAD - nameX && titleSize > 40) {
    titleSize -= 4;
    context.font = `600 ${titleSize}px ${SERIF}`;
  }
  const name = context.createLinearGradient(nameX, 0, W - PAD, 0);
  name.addColorStop(0, "#fff6e2");
  name.addColorStop(0.55, "#f2c47e");
  name.addColorStop(1, "#b9d3ff");
  context.fillStyle = name;
  context.shadowColor = "rgba(242, 196, 126, .35)";
  context.shadowBlur = 36;
  context.fillText(nameText, nameX, top + 68 + titleSize * 0.34);
  context.shadowBlur = 0;

  // Rarity and badges as small tags.
  let tagX = PAD;
  const tagY = top + 200;
  const tag = (label: string, gold: boolean) => {
    context.font = `600 24px ${SANS}`;
    const width = context.measureText(label).width + 36;
    context.strokeStyle = gold ? "rgba(242, 196, 126, .75)" : "rgba(185, 211, 255, .45)";
    context.fillStyle = gold ? "rgba(242, 196, 126, .12)" : "rgba(185, 211, 255, .06)";
    context.fillRect(tagX, tagY - 34, width, 48);
    context.strokeRect(tagX, tagY - 34, width, 48);
    context.fillStyle = gold ? "#f6d9a4" : "#c8dcff";
    context.fillText(label, tagX + 18, tagY);
    tagX += width + 14;
  };
  tag(copy.rarity(RARITY_COPY[rarity][language]), rarity === "rare");
  badges.forEach((badge) => tag(BADGE_COPY[badge][language], true));

  // The one-liner.
  let y = tagY + 84;
  const lineHeight = language === "zh" ? 64 : 54;
  context.font = `400 ${language === "zh" ? 42 : 38}px ${SERIF}`;
  context.fillStyle = "#f1ece2";
  for (const line of wrap(context, LINE_COPY[rank][style][language], W - PAD * 2, language === "zh" ? 2 : 3)) {
    context.fillText(line, PAD, y);
    y += lineHeight;
  }

  // The evidence, in the visitor's own words.
  if (reading.evidence?.note) {
    y += 14;
    context.fillStyle = "rgba(242, 196, 126, .8)";
    context.fillRect(PAD, y - 30, 4, 92);
    context.font = `500 22px ${SANS}`;
    context.fillStyle = "#8fa0b4";
    context.fillText(copy.because, PAD + 26, y - 2);
    const concept = CONCEPT_BY_KEY.get(reading.evidence.key);
    const target = concept ? "  → " + localizedName(concept.name, language, concept.key) : "";
    context.font = `600 26px ${SANS}`;
    const targetWidth = context.measureText(target).width;
    context.font = `400 30px ${SANS}`;
    context.fillStyle = "#e9eef6";
    const quote = wrap(context, "「" + reading.evidence.note + "」", W - PAD * 2 - 30 - targetWidth, 1)[0];
    context.fillText(quote, PAD + 26, y + 44);
    if (target) {
      const quoteWidth = context.measureText(quote).width;
      context.font = `600 26px ${SANS}`;
      context.fillStyle = "#f2c47e";
      context.fillText(target, PAD + 26 + quoteWidth, y + 44);
    }
  }

  // Footer: the invitation and where to go.
  context.strokeStyle = "rgba(255, 255, 255, .1)";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(PAD, H - 172);
  context.lineTo(W - PAD, H - 172);
  context.stroke();
  context.font = `400 32px ${SERIF}`;
  context.fillStyle = "#dfe6f2";
  context.fillText(copy.invite, PAD, H - 114);
  context.font = `600 26px ${SANS}`;
  context.fillStyle = "#f2c47e";
  context.fillText(copy.cta + " →", PAD, H - 72);
  if (url) {
    context.font = `500 22px ${MONO}`;
    context.fillStyle = "#7f8ea3";
    context.textAlign = "right";
    context.fillText(url, W - PAD, H - 72);
    context.textAlign = "left";
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Poster export failed"))), "image/png");
  });
}

export function posterFileName(reading: AitiReading, language: Lang) {
  const { rank, style } = reading.archetype;
  return `${COPY[language].file}-${RANK_COPY[rank][language]}${language === "zh" ? "·" : "-"}${STYLE_COPY[style][language]}.png`.replace(/\s+/g, "-");
}

/** Where the poster tells people to go: this page, without any route or view state. */
export function posterUrl(href: string) {
  try {
    const url = new URL(href);
    if (!/^https?:$/.test(url.protocol) || /^(localhost|127\.|\[::1\])/.test(url.hostname)) return "";
    return url.host + url.pathname.replace(/\/(index\.html)?$/, "");
  } catch {
    return "";
  }
}
