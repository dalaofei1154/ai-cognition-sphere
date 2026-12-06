import { CONCEPTS, CONCEPT_BY_KEY, relationsFor } from "./cognition-model";
import type { PersonalRoute, RouteStationInput } from "./personal-route";
import { routeArchetype, type Archetype } from "./route-archetype";

// AITI is the visitor-facing reading of a finished route: the archetype from
// route-archetype.ts, plus the evidence that makes it feel read rather than
// random, plus the dark stars next to what they lit. Everything is computed
// from the route in the browser; nothing is uploaded.

export const TOTAL_STARS = CONCEPTS.length;

export type AitiReading = {
  archetype: Archetype;
  lit: number;
  fromLayer: number;
  toLayer: number;
  /** The station that set the rank, quoted back as "because you wrote…". */
  evidence: RouteStationInput | null;
  /** Unlit concepts most connected to the route, closest first. */
  nearby: string[];
  /** Where the route stands on the eight layers, all from the route itself. */
  position: AitiPosition;
};

export type AitiPosition = {
  /** The layer that set the rank: the second-deepest station's. */
  reached: number;
  /** The deepest single station; deeper than `reached` when one star went ahead. */
  deepest: number;
  /** Layers with at least one lit star, surface first. */
  walked: number[];
  /** Layers left between `reached` and the boundary (layer 8). */
  toBoundary: number;
};

const layerOf = (key: string) => CONCEPT_BY_KEY.get(key)?.layer.id ?? 9;

// Concepts one relation away from `from` that the route has not lit, ranked by
// how many lit stars point at them, then shallower first so a newcomer is
// offered the easier step.
export function darkNeighbours(route: PersonalRoute, from?: string[], limit = 3) {
  const lit = new Set(route.stations.map((station) => station.key));
  const score = new Map<string, number>();
  for (const key of from ?? [...lit]) {
    const { outward, inward } = relationsFor(key);
    for (const { concept } of [...outward, ...inward]) {
      if (lit.has(concept.key)) continue;
      score.set(concept.key, (score.get(concept.key) ?? 0) + 1);
    }
  }
  return [...score]
    .sort((a, b) => b[1] - a[1] || layerOf(a[0]) - layerOf(b[0]) || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([key]) => key);
}

export function readRoute(route: PersonalRoute): AitiReading | null {
  const archetype = routeArchetype(route);
  if (!archetype) return null;
  const stations = route.stations.filter((station) => CONCEPT_BY_KEY.has(station.key));
  const layers = stations.map((station) => layerOf(station.key));
  // Mirrors the rank rule: the second-deepest station decides the depth.
  const sorted = layers.slice().sort((a, b) => b - a);
  const reached = sorted[Math.min(1, sorted.length - 1)];
  // Within that layer, the longest quote is usually the most specific one
  // ("made a searchable web page" rather than "I used AI").
  const quoted = stations.filter((station) => station.note);
  const longest = (list: RouteStationInput[]) => list
    .slice().sort((a, b) => Array.from(b.note).length - Array.from(a.note).length)[0];
  const evidence = longest(quoted.filter((station) => layerOf(station.key) === reached))
    ?? longest(quoted)
    ?? null;
  return {
    archetype,
    lit: new Set(stations.map((station) => station.key)).size,
    fromLayer: Math.min(...layers),
    toLayer: Math.max(...layers),
    evidence,
    nearby: darkNeighbours(route),
    position: {
      reached,
      deepest: sorted[0],
      walked: [...new Set(layers)].sort((a, b) => a - b),
      toBoundary: 8 - reached,
    },
  };
}
