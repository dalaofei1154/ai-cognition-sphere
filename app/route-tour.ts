import { CONCEPT_BY_KEY, conceptPosition } from "./cognition-model";
import { DEPTH_CAMERA_DISTANCES } from "./sphere-visuals";
import type { TourFrame } from "./cognition-tour";

// Any sequence of concepts becomes a camera timeline: one station at a time,
// each held long enough to read its caption, with eased transitions between.
export type RoutePace = { dwell: number; travel: number; loop: boolean };
/** Reviewing a route: time to read every caption, looping until stopped. */
export const REVIEW_PACE: RoutePace = { dwell: 4, travel: 1.2, loop: true };
/** A visitor replaying their own route: half the review time, ending on its card. */
export const PERSONAL_REVIEW_PACE: RoutePace = { dwell: 2, travel: 0.6, loop: false };
/** A shared link: about half a minute for a typical route, ending on its card. */
export const SHARE_PACE: RoutePace = { dwell: 1.3, travel: 0.75, loop: false };
export const STATION_DWELL = REVIEW_PACE.dwell;
export const ROUTE_OPENING = 2.4;
export const ROUTE_CLOSING = 3;
// The sphere holds a fixed attitude through a route tour: the camera travels
// instead, so a station's screen position stays predictable.
export const ROUTE_ROOT_YAW = -0.08;
// The camera looks almost straight down the station's own direction, so the
// station sits in front of the core. A small offset keeps the two from
// stacking exactly, which would hide the station in the core's glow.
const STATION_FRAMING_OFFSET = 0.3;
// How far from the core the camera aims, as a fraction of the station's own
// distance from it. Aiming at the station keeps it in frame centre, with the
// core behind rather than on top of it.
const STATION_TARGET_BIAS = 0.95;
// The depth table's innermost distances were chosen for looking outward from a
// layer. A station needs room for its own neighbours and the core behind it,
// so the route keeps the camera further back than that.
const STATION_MINIMUM_DISTANCE = 7.6;

export type RouteStation = {
  key: string;
  layer: number;
  azimuth: number;
  elevation: number;
  distance: number;
  /** Seconds from the tour's start at which the camera settles on this station. */
  arrivesAt: number;
};

export type RouteTour = {
  stations: RouteStation[];
  duration: number;
  pace: RoutePace;
};

export function buildRouteTour(
  keys: readonly string[],
  pace: RoutePace = REVIEW_PACE,
): RouteTour {
  const stations: RouteStation[] = [];
  let previousAzimuth = 0.08;
  keys.forEach((key) => {
    const concept = CONCEPT_BY_KEY.get(key);
    if (!concept) return;
    const terms = concept.layer.terms;
    const position = conceptPosition(
      concept.layer.id,
      terms.indexOf(concept.name),
      terms.length,
    );
    // Unwrap the azimuth so the camera takes the shorter way round rather than
    // spinning through a full turn between neighbouring stations.
    let azimuth = Math.atan2(position.x, position.z);
    while (azimuth - previousAzimuth > Math.PI) azimuth -= Math.PI * 2;
    while (previousAzimuth - azimuth > Math.PI) azimuth += Math.PI * 2;
    previousAzimuth = azimuth;
    stations.push({
      key,
      layer: concept.layer.id,
      azimuth,
      elevation: Math.asin(position.y / Math.max(0.001, position.radius)),
      distance: Math.max(
        STATION_MINIMUM_DISTANCE,
        DEPTH_CAMERA_DISTANCES[concept.layer.id],
      ),
      // Counted from kept stations, so a skipped key leaves no empty slot.
      arrivesAt: ROUTE_OPENING + stations.length * (pace.dwell + pace.travel),
    });
  });
  const last = stations[stations.length - 1];
  return {
    stations,
    duration: last ? last.arrivesAt + pace.dwell + ROUTE_CLOSING : ROUTE_OPENING,
    pace,
  };
}

function easeInOutCubic(value: number) {
  const clamped = Math.min(1, Math.max(0, value));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

function lerp(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}

export type RouteFrame = TourFrame & {
  /** Index of the station the caption should name, or null outside the route. */
  captionStation: number | null;
};

export function routeFrameAt(tour: RouteTour, seconds: number): RouteFrame {
  const { stations, duration } = tour;
  const { dwell, travel, loop } = tour.pace;
  // A route that does not loop comes to rest on the overview at its end.
  const wrapped = loop
    ? ((seconds % duration) + duration) % duration
    : Math.min(duration, Math.max(0, seconds));
  const focusWeights = new Map<string, number>();
  const labelKeys = new Set<string>();

  if (stations.length === 0) {
    return {
      depth: 0, distance: 22, azimuth: 0.08, elevation: 0.08, rootYaw: -0.08,
      targetBias: 0, pathProgress: 0, focusWeights, labelKeys, fade: 0,
      captionStation: null,
    };
  }

  const first = stations[0];
  const last = stations[stations.length - 1];
  // Before the first arrival and after the last the camera rests at the
  // overview, so the route opens and closes on the whole sphere.
  const overview = {
    depth: 0,
    distance: 22,
    azimuth: first.azimuth + ROUTE_ROOT_YAW - 0.5,
    elevation: 0.12,
    targetBias: 0,
    index: -1,
  };

  let fromState = overview;
  let toState = overview;
  let progress = 0;
  let settled: number | null = null;
  let closing = false;

  if (wrapped < first.arrivesAt) {
    toState = asState(first, 0);
    progress = wrapped / Math.max(0.001, first.arrivesAt);
  } else if (wrapped >= last.arrivesAt + dwell) {
    fromState = asState(last, stations.length - 1);
    progress = (wrapped - last.arrivesAt - dwell) / ROUTE_CLOSING;
    closing = true;
  } else {
    const index = Math.min(
      stations.length - 1,
      Math.floor((wrapped - first.arrivesAt) / (dwell + travel)),
    );
    const station = stations[index];
    const held = wrapped - station.arrivesAt;
    fromState = asState(station, index);
    if (held <= dwell || index === stations.length - 1) {
      toState = fromState;
      settled = index;
    } else {
      toState = asState(stations[index + 1], index + 1);
      progress = (held - dwell) / travel;
    }
  }

  const eased = easeInOutCubic(progress);

  // The caption names the station being approached slightly before arrival, so
  // the words and the camera settle together.
  const captionIndex = settled !== null
    ? settled
    : progress > 0.45 ? toState.index : fromState.index;
  const captionStation = captionIndex >= 0 ? captionIndex : null;

  stations.forEach((station, index) => {
    const weight = index === fromState.index
      ? 1 - eased
      : index === toState.index ? eased : 0;
    if (weight > 0.01) focusWeights.set(station.key, weight);
  });
  if (captionStation !== null) labelKeys.add(stations[captionStation].key);

  // Pulling back to the overview keeps the whole route drawn, so the route
  // ends as a complete constellation rather than rewinding.
  const pathProgress = stations.length < 2 || closing
    ? 1
    : Math.max(0, lerp(fromState.index, toState.index, eased)) / (stations.length - 1);

  const openingFade = 1 - Math.min(1, Math.max(0, wrapped / 0.85));
  const closingStart = last.arrivesAt + dwell + ROUTE_CLOSING * 0.45;
  // Only a looping tour dips to black before it starts over; a route that ends
  // stays lit so its finished constellation is the last thing on screen.
  const closingFade = !loop || wrapped < closingStart
    ? 0
    : Math.min(
        (wrapped - closingStart) / (ROUTE_CLOSING * 0.3),
        Math.max(0, (duration - wrapped) / (ROUTE_CLOSING * 0.25)),
      );

  return {
    depth: lerp(fromState.depth, toState.depth, eased),
    distance: lerp(fromState.distance, toState.distance, eased),
    azimuth: lerp(fromState.azimuth, toState.azimuth, eased),
    elevation: lerp(fromState.elevation, toState.elevation, eased),
    // The sphere turns with the route so stations arrive in front of the lens.
    rootYaw: ROUTE_ROOT_YAW,
    targetBias: lerp(fromState.targetBias, toState.targetBias, eased),
    pathProgress,
    focusWeights,
    labelKeys,
    fade: Math.max(openingFade, Math.min(1, Math.max(0, closingFade))),
    captionStation,
  };
}

function asState(station: RouteStation, index: number) {
  return {
    depth: station.layer,
    distance: station.distance,
    // World azimuth: the root's yaw turns every local direction with it.
    azimuth: station.azimuth + ROUTE_ROOT_YAW + STATION_FRAMING_OFFSET,
    elevation: station.elevation,
    targetBias: STATION_TARGET_BIAS,
    index,
  };
}

/** The first moment the camera settles on each station, for progress-dot jumps. */
export function stationArrivalTimes(tour: RouteTour) {
  return tour.stations.map((station) => station.arrivesAt);
}
