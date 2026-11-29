import type { Vector3 } from "three";

// A route that hugs the sphere instead of cutting through it. Between two
// stations the direction follows a great-circle arc (slerp) while the radius
// interpolates, so a same-layer leg stays on its shell and a cross-layer leg
// spirals down. Every leg gets the same number of samples, which keeps
// station i at curve parameter i / (stations - 1) for a uniform-index curve.
export function sphericalRoutePoints(
  stations: Vector3[],
  samplesPerLeg: number,
  lift = 1.0,
): Vector3[] {
  if (stations.length < 2) return stations.map((station) => station.clone());
  const points: Vector3[] = [];
  for (let leg = 0; leg < stations.length - 1; leg += 1) {
    const from = stations[leg];
    const to = stations[leg + 1];
    const fromRadius = from.length();
    const toRadius = to.length();
    const fromDirection = from.clone().normalize();
    const toDirection = to.clone().normalize();
    const cosine = Math.min(1, Math.max(-1, fromDirection.dot(toDirection)));
    const angle = Math.acos(cosine);
    // Nearly opposite stations have no unique arc; bend through a fixed
    // perpendicular so the route never falls into the core.
    let pivot: Vector3 | null = null;
    if (Math.PI - angle < 1e-3) {
      pivot = fromDirection.clone().cross(
        Math.abs(fromDirection.y) < 0.9 ? from.clone().set(0, 1, 0) : from.clone().set(1, 0, 0),
      ).normalize();
    }
    for (let step = 0; step < samplesPerLeg; step += 1) {
      points.push(routePoint(fromDirection, toDirection, angle, pivot, fromRadius, toRadius, step / samplesPerLeg, lift));
    }
  }
  points.push(stations[stations.length - 1].clone().multiplyScalar(lift));
  return points;
}

function routePoint(
  fromDirection: Vector3,
  toDirection: Vector3,
  angle: number,
  pivot: Vector3 | null,
  fromRadius: number,
  toRadius: number,
  progress: number,
  lift: number,
) {
  const eased = progress * progress * (3 - 2 * progress);
  const radius = (fromRadius + (toRadius - fromRadius) * eased) * lift;
  if (pivot) {
    const theta = Math.PI * progress;
    return fromDirection.clone().multiplyScalar(Math.cos(theta))
      .addScaledVector(pivot, Math.sin(theta))
      .multiplyScalar(radius);
  }
  if (angle < 1e-4) {
    return fromDirection.clone().lerp(toDirection, progress).normalize().multiplyScalar(radius);
  }
  const sine = Math.sin(angle);
  return fromDirection.clone().multiplyScalar(Math.sin((1 - progress) * angle) / sine)
    .addScaledVector(toDirection, Math.sin(progress * angle) / sine)
    .normalize()
    .multiplyScalar(radius);
}
