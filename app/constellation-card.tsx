"use client";

import { useState } from "react";
import { CONCEPT_BY_KEY, LAYERS, conceptPosition, localizedName, type Lang } from "./cognition-model";
import { routeLink, type PersonalRoute } from "./personal-route";
import { routeArchetype } from "./route-archetype";
import { BADGE_COPY, BADGE_LINE, LINE_COPY, RANK_COPY, RARITY_COPY, STYLE_COPY } from "./archetype-copy";

const COPY = {
  zh: {
    fallbackTitle: "我的 AI 路径",
    kind: "AI 路径",
    stations: "站",
    layer: (from: number, to: number) => from === to ? `第 ${from} 层` : `第 ${from} 层 → 第 ${to} 层`,
    copyLink: "复制链接",
    makeMine: "生成我的",
    replay: "再看一遍",
    privacy: (count: number) => `链接里包含这条路线的标题和 ${count} 条备注，打开链接的人都能看到。`,
    confirm: "确定复制",
    cancel: "取消",
    copied: "链接已复制",
    manual: "浏览器不允许自动复制，请手动复制下面的链接：",
    tooLong: (length: number) => `链接有 ${length} 个字符，超过 1800 的上限。请删掉几站或缩短备注后再试。`,
    rarity: (word: string) => `${word}组合`,
  },
  en: {
    fallbackTitle: "My AI path",
    kind: "AI path",
    stations: "stations",
    layer: (from: number, to: number) => from === to ? `Layer ${from}` : `Layer ${from} → ${to}`,
    copyLink: "Copy link",
    makeMine: "Map mine",
    replay: "Watch again",
    privacy: (count: number) => `The link contains this route's title and ${count} notes. Anyone who opens it can read them.`,
    confirm: "Copy",
    cancel: "Cancel",
    copied: "Link copied",
    manual: "The browser blocked copying. Copy the link below by hand:",
    tooLong: (length: number) => `The link is ${length} characters, over the 1800 limit. Remove a few stations or shorten the notes.`,
    rarity: (word: string) => `${word} combination`,
  },
} as const;

type ShareState =
  | { step: "idle" }
  | { step: "confirm" }
  | { step: "copied" }
  | { step: "manual"; url: string }
  | { step: "too-long"; length: number };

type ConstellationCardProps = {
  language: Lang;
  route: PersonalRoute;
  onReplay: () => void;
  onCompose: () => void;
};

// The finished route drawn as a star chart seen from the pole. A straight
// front view folds the far side of the sphere onto the near side, so a long
// route crossed itself into a tangle. Here each layer is its own ring, evenly
// spaced so the inner layers stay legible, and each station sits at its
// longitude on that ring. Legs within a layer follow the ring; legs between
// layers cut across. Only the layers the route touches are drawn, spread over
// the chart, so a route that stays near the surface does not collapse into
// two hairline rings around six empty ones. This is what a screenshot shares.
const OUTER_RING = 10;
const INNER_RING = 3.6;
const ringScale = (from: number, to: number) => {
  const step = to > from ? Math.min(2.4, (OUTER_RING - INNER_RING) / (to - from)) : 0;
  return (layer: number) => OUTER_RING - (layer - from) * step;
};

type ChartPoint = { layer: number; angle: number; x: number; y: number };

function legPath(from: ChartPoint, to: ChartPoint, ringRadius: (layer: number) => number) {
  const end = to.x.toFixed(2) + " " + to.y.toFixed(2);
  if (from.layer !== to.layer) return "L " + end;
  let delta = to.angle - from.angle;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta <= -Math.PI) delta += Math.PI * 2;
  if (Math.abs(delta) < 1e-3) return "L " + end;
  const radius = ringRadius(from.layer).toFixed(2);
  // The shorter way round; clockwise on screen when the longitude grows.
  return `A ${radius} ${radius} 0 0 ${delta > 0 ? 1 : 0} ${end}`;
}
export default function ConstellationCard({ language, route, onReplay, onCompose }: ConstellationCardProps) {
  const [share, setShare] = useState<ShareState>({ step: "idle" });
  const copy = COPY[language];
  const layers = route.stations.flatMap((station) => {
    const concept = CONCEPT_BY_KEY.get(station.key);
    return concept ? [concept.layer.id] : [];
  });
  const fromLayer = Math.min(...layers);
  const toLayer = Math.max(...layers);
  const ringRadius = ringScale(fromLayer, toLayer);
  const points = route.stations.flatMap((station) => {
    const concept = CONCEPT_BY_KEY.get(station.key);
    if (!concept) return [];
    const terms = concept.layer.terms;
    const position = conceptPosition(concept.layer.id, terms.indexOf(concept.name), terms.length);
    const angle = Math.atan2(position.x, position.z);
    const radius = ringRadius(concept.layer.id);
    return [{
      key: station.key,
      layer: concept.layer.id,
      color: concept.layer.color,
      name: localizedName(concept.name, language, concept.key),
      angle,
      x: Math.sin(angle) * radius,
      y: -Math.cos(angle) * radius,
    }];
  });
  if (!points.length) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const notes = route.stations.filter((station) => station.note).length;
  const archetype = routeArchetype(route);

  const copyLink = async () => {
    const link = await routeLink(route, window.location.href);
    if (!link.ok) {
      setShare({ step: "too-long", length: link.length });
      return;
    }
    try {
      await navigator.clipboard.writeText(link.url);
      setShare({ step: "copied" });
    } catch {
      setShare({ step: "manual", url: link.url });
    }
  };

  return (
    <section className="constellation-card" aria-label={route.title || copy.fallbackTitle}>
      <svg viewBox="-11 -11 22 22" role="img" aria-label={points.map((point) => point.name).join(" → ")}>
        <circle className="constellation-core" r={1.1} />
        {LAYERS.filter((layer) => layer.id >= fromLayer && layer.id <= toLayer).map((layer) => (
          <circle
            key={layer.id}
            className="constellation-ring"
            r={ringRadius(layer.id)}
            stroke={layer.color}
          />
        ))}
        <path
          className="constellation-line"
          d={"M " + first.x.toFixed(2) + " " + first.y.toFixed(2) + " "
            + points.slice(1).map((point, index) => legPath(points[index], point, ringRadius)).join(" ")}
        />
        {points.map((point, index) => (
          <circle
            key={point.key + index}
            className={index === points.length - 1 ? "constellation-star end" : "constellation-star"}
            cx={point.x}
            cy={point.y}
            r={index === 0 || index === points.length - 1 ? 0.42 : 0.28}
            fill={point.color}
          />
        ))}
      </svg>
      <div className="constellation-text">
        <small>
          {copy.kind} · {points.length} {copy.stations} · {copy.layer(first.layer, last.layer)}
        </small>
        <h2>{route.title || copy.fallbackTitle}</h2>
        <p>{first.name} → {last.name}</p>
      </div>
      {archetype && (
        <div className="constellation-archetype">
          <strong>
            {RANK_COPY[archetype.rank][language]}
            <i aria-hidden="true">·</i>
            {STYLE_COPY[archetype.style][language]}
          </strong>
          <small className={"archetype-rarity " + archetype.rarity}>
            {copy.rarity(RARITY_COPY[archetype.rarity][language])}
          </small>
          <p>{LINE_COPY[archetype.rank][archetype.style][language]}</p>
          {archetype.badges.map((badge) => (
            <p key={badge} className="archetype-badge">
              <b>{BADGE_COPY[badge][language]}</b>
              {BADGE_LINE[badge][language]}
            </p>
          ))}
        </div>
      )}
      {share.step === "confirm" ? (
        <div className="constellation-confirm" role="alertdialog" aria-label={copy.copyLink}>
          <p>{copy.privacy(notes)}</p>
          <div className="constellation-actions">
            <button type="button" className="primary" onClick={copyLink}>{copy.confirm}</button>
            <button type="button" onClick={() => setShare({ step: "idle" })}>{copy.cancel}</button>
          </div>
        </div>
      ) : (
        <div className="constellation-actions">
          <button type="button" className="primary" onClick={() => setShare({ step: "confirm" })}>
            {share.step === "copied" ? copy.copied : copy.copyLink}
          </button>
          <button type="button" onClick={onCompose}>{copy.makeMine}</button>
          <button type="button" onClick={onReplay}>{copy.replay}</button>
        </div>
      )}
      {share.step === "manual" && (
        <label className="constellation-manual">
          <span>{copy.manual}</span>
          <input readOnly value={share.url} onFocus={(event) => event.currentTarget.select()} />
        </label>
      )}
      {share.step === "too-long" && <p className="constellation-warning">{copy.tooLong(share.length)}</p>}
    </section>
  );
}
