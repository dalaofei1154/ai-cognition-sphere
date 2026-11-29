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

const RARITY: Record<RankId, Record<StyleId, Rarity>> = {
  daybreak: { seeker: "uncommon", surveyor: "common", weaver: "common", watcher: "uncommon" },
  starstream: { seeker: "common", surveyor: "common", weaver: "uncommon", watcher: "uncommon" },
  deepfield: { seeker: "uncommon", surveyor: "rare", weaver: "uncommon", watcher: "rare" },
  horizon: { seeker: "rare", surveyor: "rare", weaver: "rare", watcher: "rare" },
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
  const deepest = Math.max(...layers);
  const rank = RANK_BY_DEPTH[deepest - 1] ?? "horizon";

  const legs = layers.length - 1;
  let flat = 0;
  let back = 0;
  for (let index = 1; index < layers.length; index += 1) {
    const delta = layers[index] - layers[index - 1];
    if (delta === 0) flat += 1;
    else if (delta < 0) back += 1;
  }
  const notes = route.stations.filter((station) => station.note.trim()).length;
  // Order matters: the first rule that fits wins, so a short route with a note
  // on almost every stop reads as someone who lingered, not as someone narrow.
  const style: StyleId =
    layers.length <= 5 && notes / layers.length >= 0.6 ? "watcher"
      : legs > 0 && flat / legs >= 0.5 ? "surveyor"
        : legs > 0 && back / legs >= 0.25 ? "weaver"
          : "seeker";

  const badges: BadgeId[] = [];
  if (new Set(layers).size === 8) badges.push("all-sky");
  if (layers[0] === 1 && layers[layers.length - 1] === 8) badges.push("traverser");
  return { rank, style, rarity: RARITY[rank][style], badges };
}
