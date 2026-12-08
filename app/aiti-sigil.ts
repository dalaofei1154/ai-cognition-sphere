import type { RankId, StyleId } from "./route-archetype";

// Each AITI type has a sigil, drawn from its two axes so the sixteen read as
// one family. Rank sets the orbits: one ring at Daybreak, four at the Event
// Horizon, whose core turns dark. Style sets the figure inside: the Seeker's
// spiral runs inward to the source, the Surveyor's scan sweeps the outer sky,
// the Weaver's lines interlace, the Watcher's lens holds one bright point.
// The markup is generated here, with no visitor text in it, so the same string
// serves the page, the gallery and the poster.

const GOLD = "#f2c47e";
const BLUE = "#b9d3ff";
const PALE = "#fff6e2";
const ORBITS: Record<RankId, number> = { daybreak: 1, starstream: 2, deepfield: 3, horizon: 4 };

const f = (value: number) => value.toFixed(2);

function orbits(rank: RankId) {
  const count = ORBITS[rank];
  return Array.from({ length: count }, (_, index) => {
    const radius = 46 - index * 7;
    const opacity = 0.9 - index * 0.16;
    const dash = index % 2 ? ` stroke-dasharray="1.2 3.4"` : "";
    return `<circle class="sigil-orbit" r="${radius}" fill="none" stroke="${index ? BLUE : GOLD}" stroke-width="${index ? 0.7 : 1.1}" opacity="${f(opacity)}"${dash}/>`;
  }).join("") + (count > 1
    // A small moon on the outer orbit, placed by rank so each tier differs.
    ? `<circle r="2.2" cx="${f(Math.sin(count * 1.3) * 46)}" cy="${f(-Math.cos(count * 1.3) * 46)}" fill="${PALE}"/>`
    : "");
}

function figure(style: StyleId) {
  switch (style) {
    case "seeker": {
      // A logarithmic spiral from the rim to the centre.
      const points: string[] = [];
      for (let step = 0; step <= 64; step += 1) {
        const turn = step / 64;
        const radius = 30 * Math.pow(0.08, turn);
        const angle = -Math.PI / 2 + turn * Math.PI * 3.2;
        points.push(f(Math.cos(angle) * radius) + " " + f(Math.sin(angle) * radius));
      }
      return `<path class="sigil-figure" d="M ${points.join(" L ")}" fill="none" stroke="${GOLD}" stroke-width="1.6" stroke-linecap="round"/>`
        + `<circle cx="0" cy="-30" r="2.4" fill="${BLUE}"/>`;
    }
    case "surveyor": {
      // A scan sector and the stars it has swept.
      const sector = `<path d="M 0 0 L ${f(Math.cos(-2.3) * 32)} ${f(Math.sin(-2.3) * 32)} A 32 32 0 0 1 ${f(Math.cos(-0.85) * 32)} ${f(Math.sin(-0.85) * 32)} Z" fill="${GOLD}" opacity=".16"/>`;
      const sweep = `<path class="sigil-figure" d="M 0 0 L ${f(Math.cos(-0.85) * 32)} ${f(Math.sin(-0.85) * 32)}" stroke="${GOLD}" stroke-width="1.6" stroke-linecap="round"/>`;
      const stars = [0.2, 1.1, 1.9, 2.6, 3.5, 4.3, 5.2].map((angle, index) => {
        const radius = 20 + (index % 3) * 5;
        return `<circle cx="${f(Math.cos(angle) * radius)}" cy="${f(Math.sin(angle) * radius)}" r="${index % 2 ? 1.3 : 1.9}" fill="${index % 2 ? BLUE : PALE}"/>`;
      }).join("");
      return sector + sweep + stars;
    }
    case "weaver": {
      // Two triangles interlaced, joined at six nodes.
      const node = (index: number) => {
        const angle = -Math.PI / 2 + (index * Math.PI) / 3;
        return [Math.cos(angle) * 28, Math.sin(angle) * 28] as const;
      };
      const triangle = (offset: number) => {
        const [a, b, c] = [0, 2, 4].map((index) => node(index + offset));
        return `M ${f(a[0])} ${f(a[1])} L ${f(b[0])} ${f(b[1])} L ${f(c[0])} ${f(c[1])} Z`;
      };
      const nodes = [0, 1, 2, 3, 4, 5].map((index) => {
        const [x, y] = node(index);
        return `<circle cx="${f(x)}" cy="${f(y)}" r="2.2" fill="${index % 2 ? BLUE : PALE}"/>`;
      }).join("");
      return `<path class="sigil-figure" d="${triangle(0)}" fill="none" stroke="${GOLD}" stroke-width="1.5" stroke-linejoin="round"/>`
        + `<path class="sigil-figure" d="${triangle(1)}" fill="none" stroke="${BLUE}" stroke-width="1.1" stroke-linejoin="round"/>`
        + nodes;
    }
    case "watcher":
      // A lens with one point held at its centre.
      return `<path class="sigil-figure" d="M -32 0 Q 0 -26 32 0 Q 0 26 -32 0 Z" fill="none" stroke="${GOLD}" stroke-width="1.6" stroke-linejoin="round"/>`
        + `<circle r="10" fill="none" stroke="${BLUE}" stroke-width="1"/>`;
  }
}

function core(rank: RankId) {
  if (rank === "horizon") {
    // The event horizon: a dark core rimmed with light.
    return `<circle r="5.4" fill="#05070d" stroke="${PALE}" stroke-width="1.4"/>`;
  }
  return `<circle r="3.6" fill="${PALE}"/><circle r="7" fill="${PALE}" opacity=".14"/>`;
}

/** The sigil's inner markup for a `viewBox="-50 -50 100 100"` canvas. */
export function sigilMarkup(rank: RankId, style: StyleId) {
  return orbits(rank) + figure(style) + core(rank);
}

export function sigilSvg(rank: RankId, style: StyleId) {
  return `<svg viewBox="-50 -50 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${sigilMarkup(rank, style)}</svg>`;
}
