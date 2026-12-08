import { homepage } from "../package.json";
import { CONCEPTS, ZH_NAMES, localizedName, type Lang } from "./cognition-model";
import { CONCEPT_NOTES } from "./concept-notes";

// The exchange format a visitor's own AI writes and the visitor pastes back:
//
//   ACS-PATH 1
//   title: 从写周报到搭智能体
//   1:CHATBOT | 第一次用它写周报
//   2:RAG | 让它读公司文档，结果它开始编页码
//
// Everything pasted here is untrusted. The parser only ever returns concept
// keys that exist and short plain strings; rendering stays as React text.

export const ROUTE_HEADER = "ACS-PATH 1";
export const ROUTE_MIN_STATIONS = 3;
export const ROUTE_MAX_STATIONS = 20;
export const ROUTE_TITLE_MAX = 40;
export const ROUTE_NOTE_MAX = 60;
export const ROUTE_LINK_MAX = 1800;
export const ROUTE_HASH_PREFIX = "#route=";

const PASTE_MAX = 20000;
const PAYLOAD_MAX = 4096;

export type RouteStationInput = { key: string; note: string };
export type PersonalRoute = { title: string; stations: RouteStationInput[] };
export type SkipReason = "format" | "unknown" | "duplicate" | "limit";
export type SkippedLine = { line: number; text: string; reason: SkipReason };
export type RouteError = "missing-header" | "too-few" | "unreadable";
export type RouteParseResult =
  | { ok: true; route: PersonalRoute; skipped: SkippedLine[]; truncated: boolean }
  | { ok: false; error: RouteError; skipped: SkippedLine[]; found: number };

// Control characters, zero-width marks and bidi overrides can disguise text,
// so they are removed before anything is matched or shown.
const INVISIBLE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;

function normalizeName(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\-_·・.'’"“”()（）]/g, "");
}

function clip(value: string, max: number) {
  const points = Array.from(value.trim());
  return points.length > max ? points.slice(0, max - 1).join("") + "…" : points.join("");
}

// Every way a reader or an AI might name a concept: the key's own name, both
// display names, the plain Chinese name, and the reading notes' aliases.
const NAME_INDEX = (() => {
  const index = new Map<string, string[]>();
  const add = (name: string | undefined, key: string) => {
    const normalized = name ? normalizeName(name) : "";
    if (!normalized) return;
    const keys = index.get(normalized) ?? [];
    if (!keys.includes(key)) keys.push(key);
    index.set(normalized, keys);
  };
  CONCEPTS.forEach((concept) => {
    add(concept.name, concept.key);
    add(localizedName(concept.name, "zh", concept.key), concept.key);
    add(localizedName(concept.name, "en", concept.key), concept.key);
    add(ZH_NAMES[concept.name], concept.key);
    const note = CONCEPT_NOTES[concept.key];
    note?.aliases.zh.forEach((alias) => add(alias, concept.key));
    note?.aliases.en.forEach((alias) => add(alias, concept.key));
  });
  return index;
})();

function resolveConcept(name: string, layer: number | null) {
  // An AI may copy the table row whole ("CHATBOT — 对话机器人"); try the
  // part before the dash or bracket too.
  const candidates = [name, name.split(/\s+[—–-]\s+|[（(]/)[0]];
  for (const candidate of candidates) {
    const keys = NAME_INDEX.get(normalizeName(candidate));
    if (!keys?.length) continue;
    // Five names exist on two layers; the layer number picks between them.
    const inLayer = layer ? keys.find((key) => key.startsWith(layer + ":")) : undefined;
    return inLayer ?? keys[0];
  }
  return null;
}

function cleanLine(line: string) {
  let text = line.replace(INVISIBLE, " ").trim();
  text = text.replace(/^>\s?/, "");
  text = text.replace(/^(?:[-*•]\s+|\d+[.)、]\s+)/, "");
  const quoted = text.match(/^["“'「『](.*)["”'」』]$/);
  if (quoted) text = quoted[1];
  return text.trim();
}

const isHeader = (line: string) => /^ACS-PATH\s+1$/i.test(line);
const isFence = (line: string) => line.trim().startsWith("```");

export function parseRoute(text: string): RouteParseResult {
  const lines = String(text ?? "").slice(0, PASTE_MAX).replace(/\r\n?/g, "\n").split("\n");
  // Chat answers often wrap the block in a sentence or two. Start at the
  // header, and if it sits inside a code fence, stop where the fence closes.
  const start = lines.findIndex((line) => isHeader(cleanLine(line)));
  if (start < 0) return { ok: false, error: "missing-header", skipped: [], found: 0 };
  let end = lines.length;
  if (lines.slice(0, start).filter(isFence).length % 2 === 1) {
    const close = lines.findIndex((line, index) => index > start && isFence(line));
    if (close > 0) end = close;
  }

  let title = "";
  let truncated = false;
  const stations: RouteStationInput[] = [];
  const skipped: SkippedLine[] = [];
  const skip = (index: number, line: string, reason: SkipReason) => {
    skipped.push({ line: index + 1, text: clip(line, 80), reason });
  };

  for (let index = start + 1; index < end; index += 1) {
    const line = cleanLine(lines[index]);
    if (!line || isFence(line)) continue;

    const titleMatch = line.match(/^(?:title|标题)\s*[:：]\s*(.*)$/i);
    if (titleMatch) {
      if (!title) {
        truncated ||= Array.from(titleMatch[1].trim()).length > ROUTE_TITLE_MAX;
        title = clip(titleMatch[1], ROUTE_TITLE_MAX);
      }
      continue;
    }

    const match = line.match(/^(?:([1-8])\s*[:：]\s*)?([^|｜]+?)\s*(?:[|｜]\s*(.*))?$/);
    if (!match) {
      skip(index, line, "format");
      continue;
    }
    const key = resolveConcept(match[2], match[1] ? Number(match[1]) : null);
    if (!key) {
      skip(index, line, "unknown");
      continue;
    }
    const rawNote = (match[3] ?? "").trim();
    truncated ||= Array.from(rawNote).length > ROUTE_NOTE_MAX;
    const note = clip(rawNote, ROUTE_NOTE_MAX);
    const previous = stations[stations.length - 1];
    if (previous?.key === key) {
      if (!previous.note && note) previous.note = note;
      skip(index, line, "duplicate");
      continue;
    }
    if (stations.length >= ROUTE_MAX_STATIONS) {
      skip(index, line, "limit");
      continue;
    }
    stations.push({ key, note });
  }

  if (stations.length < ROUTE_MIN_STATIONS) {
    return { ok: false, error: "too-few", skipped, found: stations.length };
  }
  return { ok: true, route: { title, stations }, skipped, truncated };
}

export function serializeRoute(route: PersonalRoute) {
  return [
    ROUTE_HEADER,
    "title: " + route.title,
    ...route.stations.map((station) => (
      station.note ? station.key + " | " + station.note : station.key
    )),
  ].join("\n");
}

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string) {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/")
    + "===".slice((text.length + 3) % 4);
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

async function transform(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const source = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(source).arrayBuffer());
}

// "1" + deflate-raw, or "0" + plain UTF-8 where CompressionStream is missing.
export async function encodeRoute(route: PersonalRoute) {
  const bytes = new TextEncoder().encode(serializeRoute(route));
  if (typeof CompressionStream === "function") {
    try {
      return "1" + toBase64Url(await transform(bytes, new CompressionStream("deflate-raw")));
    } catch {
      // Fall through to the uncompressed form.
    }
  }
  return "0" + toBase64Url(bytes);
}

// Decoding re-runs the paste parser, so a link gets exactly the same checks as
// text pasted by hand.
export async function decodeRoute(payload: string): Promise<RouteParseResult> {
  const unreadable: RouteParseResult = { ok: false, error: "unreadable", skipped: [], found: 0 };
  if (payload.length > PAYLOAD_MAX || !/^[01][A-Za-z0-9_-]+$/.test(payload)) return unreadable;
  try {
    let bytes = fromBase64Url(payload.slice(1));
    if (payload[0] === "1") {
      if (typeof DecompressionStream !== "function") return unreadable;
      bytes = await transform(bytes, new DecompressionStream("deflate-raw"));
    }
    if (bytes.length > PASTE_MAX) return unreadable;
    return parseRoute(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return unreadable;
  }
}

export function routePayloadFromHash(hash: string) {
  return hash.startsWith(ROUTE_HASH_PREFIX) ? hash.slice(ROUTE_HASH_PREFIX.length) : null;
}

/** The link goes in the hash so the route never reaches a server log. */
export async function routeLink(route: PersonalRoute, base: string) {
  const current = new URL(base);
  const shareUrl = current.protocol === "file:" ? new URL(homepage) : current;
  if (current.protocol === "file:" && current.searchParams.get("lang") === "zh") {
    shareUrl.searchParams.set("lang", "zh");
  }
  // A route link opens on the route alone, not on whatever the sharer had open.
  ["concept", "layer", "view"].forEach((key) => shareUrl.searchParams.delete(key));
  shareUrl.hash = ROUTE_HASH_PREFIX + await encodeRoute(route);
  const url = shareUrl.href;
  return url.length < ROUTE_LINK_MAX
    ? { ok: true as const, url }
    : { ok: false as const, length: url.length };
}

const PROMPT_COPY = {
  zh: {
    intro: "请把我下面写的“我用 AI 的经历”整理成一条概念路线。",
    rules: [
      "只输出一个代码块，内容严格按示例格式，不要任何解释。",
      "按我经历的先后顺序，从概念表里选 5–15 个概念。",
      "每行写成：层号:KEY | 备注。KEY 必须原样照抄概念表。",
      "备注摘录我原文中对应的那一句，不超过 30 字，不要改写、不要编造。",
      "不确定是否涉及的概念，宁可不选。",
      "title 是这条路线的标题，不超过 20 字。",
    ],
    example: "格式示例：",
    exampleTitle: "从写周报到搭智能体",
    exampleNotes: ["第一次用它写周报", "发现问法决定答案", "让它读公司文档，结果它开始编页码"],
    table: "概念表（KEY — 中文名 / English）：",
    story: "我的经历：",
    placeholder: "（在这里写你的经历，越具体越好）",
  },
  en: {
    intro: "Turn my account below of how I have used AI into a route through these concepts.",
    rules: [
      "Output a single code block in exactly the example format, with no explanation.",
      "Pick 5–15 concepts from the table, in the order I met them.",
      "Write each line as layer:KEY | note, copying the KEY exactly from the table.",
      "Each note quotes the words from my account that point to the concept, 30 characters at most. Do not paraphrase or invent.",
      "If you are unsure a concept applies, leave it out.",
      "The title names the whole route, 30 characters at most.",
    ],
    example: "Example:",
    exampleTitle: "From weekly reports to agents",
    exampleNotes: ["Drafted my first weekly report", "Learned the question shapes the answer", "Fed it company docs; it invented page numbers"],
    table: "Concepts (KEY — 中文名 / English):",
    story: "My experience:",
    placeholder: "(Write your experience here. The more specific, the better.)",
  },
} as const;

// Built from CONCEPTS on demand, so the list can never drift from the data.
// When the visitor has already written their story here, it goes in place of
// the placeholder, so they copy once and send.
export function buildRoutePrompt(lang: Lang, story = "") {
  const copy = PROMPT_COPY[lang];
  const exampleKeys = ["1:CHATBOT", "1:PROMPT", "2:RAG"];
  return [
    copy.intro,
    "",
    ...copy.rules.map((rule, index) => index + 1 + ". " + rule),
    "",
    copy.example,
    "```",
    ROUTE_HEADER,
    "title: " + copy.exampleTitle,
    ...exampleKeys.map((key, index) => key + " | " + copy.exampleNotes[index]),
    "```",
    "",
    copy.table,
    ...CONCEPTS.map((concept) => (
      concept.key + " — "
      + localizedName(concept.name, "zh", concept.key) + " / "
      + localizedName(concept.name, "en", concept.key)
    )),
    "",
    copy.story,
    story.replace(INVISIBLE, " ").trim() || copy.placeholder,
  ].join("\n");
}
