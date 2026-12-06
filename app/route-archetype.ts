import { CONCEPT_BY_KEY } from "./cognition-model";
import type { PersonalRoute } from "./personal-route";

// A finished route gets a name, the way a quiz gives you a type. Two axes:
// how deep the route reached (rank) and what kind of AI work it describes
// (style). Both are
// read from the route itself, so the result is computed in the browser and
// never depends on other visitors' data. There is no score and no percentile:
// a percentile would need a real population, which would mean uploading
// routes, and the compose panel promises we upload nothing.
export type RankId = "daybreak" | "starstream" | "deepfield" | "horizon";
export type StyleId = "seeker" | "surveyor" | "weaver" | "watcher";
export type BadgeId = "all-sky" | "traverser";
export type Rarity = "common" | "uncommon" | "rare";
export type Archetype = { rank: RankId; style: StyleId; rarity: Rarity; badges: BadgeId[] };

const RANK_BY_DEPTH: RankId[] = [
  "daybreak", "daybreak", "starstream", "starstream",
  "deepfield", "deepfield", "horizon", "horizon",
];

// Tiers follow a simulation of 6,000 visitor-like routes from four profiles
// (casual, maker, builder, researcher), 5–15 concepts each, as an AI would
// pick them from a visitor's story: over 8% common, 2–8% uncommon, under 2%
// rare. It is a model of likely routes, not visitor data; revisit once real
// routes are shared.
export const RARITY: Record<RankId, Record<StyleId, Rarity>> = {
  daybreak: { seeker: "uncommon", surveyor: "uncommon", weaver: "common", watcher: "uncommon" },
  starstream: { seeker: "uncommon", surveyor: "uncommon", weaver: "common", watcher: "uncommon" },
  deepfield: { seeker: "uncommon", surveyor: "rare", weaver: "uncommon", watcher: "uncommon" },
  horizon: { seeker: "common", surveyor: "rare", weaver: "uncommon", watcher: "rare" },
};

function routeLayers(route: PersonalRoute) {
  return route.stations.flatMap((station) => {
    const concept = CONCEPT_BY_KEY.get(station.key);
    return concept ? [concept.layer.id] : [];
  });
}

// Style reads what kind of AI work the route describes. Each concept votes
// for one style, matching the one-liners in archetype-copy.ts:
//   seeker    asks how it works (model mechanisms, theory)
//   surveyor  tries many capabilities and compares them (generation, evals)
//   weaver    connects pieces into something that runs (coding, APIs, agents)
//   watcher   steers and guards it (prompts, guardrails, failure modes)
// Shape used to decide this, but visitor routes mostly stay in layers 1–2,
// where every step is sideways, so nearly everyone got the same style.
// Notes are not used: the prompt asks the AI to quote every line.
const LAYER_THEME: Record<number, StyleId | null> = {
  1: null, 2: "weaver", 3: "seeker", 4: "watcher", 5: "weaver", 6: "watcher", 7: "seeker", 8: "seeker",
};
const THEME_OVERRIDES: Record<string, StyleId | null> = {
  // Layer 1: "AI", "AIGC", "CHATBOT" and "LLM" say nothing about what was done.
  ...Object.fromEntries([
    "TEXT GENERATION", "IMAGE GENERATION", "TEXT-TO-IMAGE", "TEXT-TO-VIDEO",
    "MULTIMODAL", "SPEECH", "VOICE CLONING", "AI SEARCH",
  ].map((name) => ["1:" + name, "surveyor"])),
  "1:AI CODING": "weaver",
  "1:VIBE CODING": "weaver",
  "1:PROMPT": "watcher",
  "1:SYSTEM PROMPT": "watcher",
  "1:DEEPFAKE": "watcher",
  "1:LLM": null,
  "1:FOUNDATION MODEL": null,
  ...Object.fromEntries([
    "TOKEN", "CONTEXT WINDOW", "DIFFUSION", "OPEN WEIGHTS", "AGI",
  ].map((name) => ["1:" + name, "seeker"])),
  // Layer 2 builds; a few concepts are about steering or understanding instead.
  "2:ZERO-SHOT": "watcher",
  "2:FEW-SHOT": "watcher",
  "2:STRUCTURED OUTPUT": "watcher",
  "2:HUMAN IN LOOP": "watcher",
  "2:INFERENCE": "seeker",
  "2:TEMPERATURE": "seeker",
  "2:EMBEDDING": "seeker",
  // Layer 3: adapting a model is building with it.
  ...Object.fromEntries([
    "FINE-TUNING", "SFT", "LoRA", "QUANTIZATION", "DISTILLATION", "SYNTHETIC DATA",
  ].map((name) => ["3:" + name, "weaver"])),
  // Layer 4: testing and comparing is surveying; plumbing is building.
  ...Object.fromEntries([
    "BENCHMARK", "EVALUATION", "OFFLINE EVAL", "ONLINE EVAL", "A/B TEST",
    "LLM-AS-JUDGE", "MODEL ROUTING", "LOCAL LLM", "EDGE AI",
  ].map((name) => ["4:" + name, "surveyor"])),
  ...Object.fromEntries([
    "DATASET", "DATA PIPELINE", "TRAINING SET", "VALIDATION SET", "TEST SET",
    "CACHING", "LATENCY", "THROUGHPUT", "TOKEN COST", "KV CACHE", "COMPUTE",
  ].map((name) => ["4:" + name, "weaver"])),
  "5:HUMAN OVERRIDE": "watcher",
  "5:FAIL-SAFE": "watcher",
  "6:INTERPRETABILITY": "seeker",
  "6:GENERALIZATION": "seeker",
  "6:OVERFITTING": "seeker",
  "7:ETHICS": "watcher",
  "7:EPISTEMOLOGY": "watcher",
  ...Object.fromEntries([
    "HCI", "COGNITIVE SCIENCE", "NEUROSCIENCE", "SYSTEMS THEORY", "CYBERNETICS",
  ].map((name) => ["7:" + name, "weaver"])),
  "8:ALIGNMENT": "watcher",
  "8:CONTROLLABILITY": "watcher",
};

export const THEME_OVERRIDE_KEYS = Object.keys(THEME_OVERRIDES);

/** The style a single concept votes for, or null for a generic concept. */
export function conceptTheme(key: string): StyleId | null {
  if (key in THEME_OVERRIDES) return THEME_OVERRIDES[key];
  const concept = CONCEPT_BY_KEY.get(key);
  return concept ? LAYER_THEME[concept.layer.id] ?? null : null;
}

// Most votes wins. A tie goes to whichever tied style appears latest in the
// route: the AI lists concepts in the order the visitor met them, so the
// latest is where they have got to. A route of only generic concepts (chat
// and nothing else) is a Watcher: one AI, used closely.
export function routeStyle(keys: string[]): StyleId {
  const votes = new Map<StyleId, { count: number; last: number }>();
  keys.forEach((key, index) => {
    const theme = conceptTheme(key);
    if (!theme) return;
    const vote = votes.get(theme) ?? { count: 0, last: -1 };
    votes.set(theme, { count: vote.count + 1, last: index });
  });
  let best: StyleId = "watcher";
  let bestVote = { count: 0, last: -1 };
  votes.forEach((vote, theme) => {
    if (vote.count > bestVote.count || (vote.count === bestVote.count && vote.last > bestVote.last)) {
      best = theme;
      bestVote = vote;
    }
  });
  return best;
}

export function routeArchetype(route: PersonalRoute): Archetype | null {
  const layers = routeLayers(route);
  if (!layers.length) return null;
  // Rank comes from the second-deepest station, so one stray deep concept
  // (an AI adding ALIGNMENT to a casual route) does not lift the whole route.
  const sorted = layers.slice().sort((a, b) => b - a);
  const reached = sorted[Math.min(1, sorted.length - 1)];
  const rank = RANK_BY_DEPTH[reached - 1] ?? "horizon";

  const style = routeStyle(route.stations.map((station) => station.key).filter((key) => CONCEPT_BY_KEY.has(key)));

  const badges: BadgeId[] = [];
  if (new Set(layers).size === 8) badges.push("all-sky");
  if (layers[0] === 1 && layers[layers.length - 1] === 8) badges.push("traverser");
  return { rank, style, rarity: RARITY[rank][style], badges };
}
