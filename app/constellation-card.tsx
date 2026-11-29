"use client";

import { useState } from "react";
import { CONCEPT_BY_KEY, LAYERS, conceptPosition, localizedName, type Lang } from "./cognition-model";
import { routeLink, type PersonalRoute } from "./personal-route";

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

const RING_SCALE = 10 / LAYERS[0].radius;

// The finished route drawn flat, front view: each layer a ring, each station a
// star at its real place on the sphere. This is what a screenshot shares.
export default function ConstellationCard({ language, route, onReplay, onCompose }: ConstellationCardProps) {
  const [share, setShare] = useState<ShareState>({ step: "idle" });
  const copy = COPY[language];
  const points = route.stations.flatMap((station) => {
    const concept = CONCEPT_BY_KEY.get(station.key);
    if (!concept) return [];
    const terms = concept.layer.terms;
    const position = conceptPosition(concept.layer.id, terms.indexOf(concept.name), terms.length);
    return [{
      key: station.key,
      layer: concept.layer.id,
      color: concept.layer.color,
      name: localizedName(concept.name, language, concept.key),
      x: position.x * RING_SCALE,
      y: -position.y * RING_SCALE,
    }];
  });
  if (!points.length) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const notes = route.stations.filter((station) => station.note).length;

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
        {LAYERS.map((layer) => (
          <circle
            key={layer.id}
            className="constellation-ring"
            r={layer.radius * RING_SCALE}
            stroke={layer.color}
          />
        ))}
        <polyline
          className="constellation-line"
          points={points.map((point) => point.x.toFixed(2) + "," + point.y.toFixed(2)).join(" ")}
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
