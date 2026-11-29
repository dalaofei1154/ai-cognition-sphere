import { CONCEPT_BY_KEY } from "./cognition-model";
import type { PersonalRoute } from "./personal-route";

// A finished route gets a name, the way a quiz gives you a type. Two axes:
// how deep the route reached (rank) and the shape it traced (style). Both are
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

// Tiers follow a simulation of 6,000 routes from three visitor profiles
// (casual, builder, researcher): over 8% common, 2–8% uncommon, under 2% rare.
// It is a model of likely routes, not visitor data; revisit once real routes
// are shared.
const RARITY: Record<RankId, Record<StyleId, Rarity>> = {
  daybreak: { seeker: "rare", surveyor: "common", weaver: "rare", watcher: "common" },
  starstream: { seeker: "uncommon", surveyor: "common", weaver: "uncommon", watcher: "uncommon" },
  deepfield: { seeker: "common", surveyor: "uncommon", weaver: "uncommon", watcher: "rare" },
  horizon: { seeker: "common", surveyor: "uncommon", weaver: "rare", watcher: "rare" },
};

function routeLayers(route: PersonalRoute) {
  return route.stations.flatMap((station) => {
    const concept = CONCEPT_BY_KEY.get(station.key);
    return concept ? [concept.layer.id] : [];
  });
}

export function routeArchetype(route: PersonalRoute): Archetype | null {
  const layers = routeLayers(route);
  if (!layers.length) return null;
  // Rank comes from the second-deepest station, so one stray deep concept
  // (an AI adding ALIGNMENT to a casual route) does not lift the whole route.
  const sorted = layers.slice().sort((a, b) => b - a);
  const reached = sorted[Math.min(1, sorted.length - 1)];
  const rank = RANK_BY_DEPTH[reached - 1] ?? "horizon";

  const legs = layers.length - 1;
  let flat = 0;
  let back = 0;
  for (let index = 1; index < layers.length; index += 1) {
    const delta = layers[index] - layers[index - 1];
    if (delta === 0) flat += 1;
    else if (delta < 0) back += 1;
  }
  // Order matters: the first rule that fits wins. Notes are not used: the
  // prompt asks the AI to annotate every line, so they carry no signal.
  const style: StyleId =
    layers.length <= 6 ? "watcher"
      : legs > 0 && flat / legs >= 0.5 ? "surveyor"
        : legs > 0 && back / legs >= 0.25 ? "weaver"
          : "seeker";

  const badges: BadgeId[] = [];
  if (new Set(layers).size === 8) badges.push("all-sky");
  if (layers[0] === 1 && layers[layers.length - 1] === 8) badges.push("traverser");
  return { rank, style, rarity: RARITY[rank][style], badges };
}
