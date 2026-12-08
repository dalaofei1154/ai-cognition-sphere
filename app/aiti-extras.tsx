"use client";

import { useState } from "react";
import { LAYERS, type Lang } from "./cognition-model";
import { AITI_COPY } from "./aiti-copy";
import type { AitiReading } from "./aiti";
import { LINE_COPY, RANK_COPY, RARITY_COPY, STYLE_COPY } from "./archetype-copy";
import { sigilMarkup } from "./aiti-sigil";
import { posterFileName, posterUrl, renderPoster } from "./aiti-poster";
import { RARITY, type RankId, type StyleId } from "./route-archetype";
import type { PersonalRoute } from "./personal-route";

const COPY = {
  zh: {
    poster: "保存 AITI 海报",
    making: "正在生成…",
    saved: "海报已保存",
    failed: "生成失败，请截图分享",
    gallery: "看看全部 16 种 AITI",
    galleryClose: "收起",
    galleryHelp: "深度看你走到第几层，风格看你点亮的星大多关于什么。",
    you: "你",
    depth: ["第 1–2 层", "第 3–4 层", "第 5–6 层", "第 7–8 层"],
  },
  en: {
    poster: "Save AITI poster",
    making: "Rendering…",
    saved: "Poster saved",
    failed: "Couldn't render. Take a screenshot instead",
    gallery: "See all 16 AITI types",
    galleryClose: "Hide",
    galleryHelp: "Depth is how far down you went. Style is what most of your stars are about.",
    you: "You",
    depth: ["Layers 1–2", "Layers 3–4", "Layers 5–6", "Layers 7–8"],
  },
} as const;

const RANKS: RankId[] = ["daybreak", "starstream", "deepfield", "horizon"];
const STYLES: StyleId[] = ["seeker", "surveyor", "weaver", "watcher"];

export function Sigil({ rank, style, className }: { rank: RankId; style: StyleId; className?: string }) {
  return (
    <svg
      className={"aiti-sigil " + (className ?? "")}
      viewBox="-50 -50 100 100"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: sigilMarkup(rank, style) }}
    />
  );
}

// Saves the result as an image. On phones that can share files the system
// share sheet opens, so the poster goes straight to a chat; elsewhere it downloads.
export function PosterButton({ route, reading, language, className }: {
  route: PersonalRoute; reading: AitiReading; language: Lang; className?: string;
}) {
  const [state, setState] = useState<"idle" | "making" | "saved" | "failed">("idle");
  const copy = COPY[language];
  const save = async () => {
    setState("making");
    try {
      const blob = await renderPoster(route, reading, language, posterUrl(window.location.href));
      const name = posterFileName(reading, language);
      const file = new File([blob], name, { type: "image/png" });
      const coarse = window.matchMedia("(pointer: coarse)").matches;
      if (coarse && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          setState("saved");
          return;
        } catch (error) {
          if ((error as DOMException).name === "AbortError") {
            setState("idle");
            return;
          }
        }
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      setState("saved");
    } catch {
      setState("failed");
    }
  };
  const label = state === "making" ? copy.making : state === "saved" ? copy.saved : state === "failed" ? copy.failed : copy.poster;
  return (
    <button type="button" className={className} onClick={save} disabled={state === "making"} aria-live="polite">
      {label}
    </button>
  );
}

// All sixteen types on one grid, the visitor's lit up. Seeing the other
// fifteen is what makes people ask their friends which one they got.
export function AitiGallery({ language, current }: { language: Lang; current: AitiReading["archetype"] }) {
  const [open, setOpen] = useState(false);
  const copy = COPY[language];
  return (
    <div className={open ? "aiti-gallery open" : "aiti-gallery"}>
      <button type="button" className="aiti-link" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? copy.galleryClose : copy.gallery}
      </button>
      {open && (
        <>
          <p className="aiti-help">{copy.galleryHelp}</p>
          <div className="aiti-gallery-grid" role="list">
            {RANKS.map((rank, row) => (
              <div key={rank} className="aiti-gallery-row" role="presentation">
                <small>{RANK_COPY[rank][language]}<span>{copy.depth[row]}</span></small>
                {STYLES.map((style) => {
                  const mine = rank === current.rank && style === current.style;
                  return (
                    <div
                      key={style}
                      role="listitem"
                      className={["aiti-gallery-cell", mine && "mine", RARITY[rank][style]].filter(Boolean).join(" ")}
                      title={LINE_COPY[rank][style][language]}
                    >
                      <Sigil rank={rank} style={style} />
                      <b>{STYLE_COPY[style][language]}</b>
                      <span>{mine ? copy.you : RARITY_COPY[RARITY[rank][style]][language]}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// "Your position": the eight layers from surface to boundary as one track.
// Walked layers are filled in their colour, the layer that set the rank is
// marked, and a star that went deeper on its own is a hollow tick. Everything
// comes from the visitor's route; nothing is compared with other visitors.
export function DepthTrack({ language, position }: { language: Lang; position: AitiReading["position"] }) {
  const text = AITI_COPY[language];
  const { reached, deepest, walked, toBoundary } = position;
  return (
    <div className="aiti-position">
      <small>{text.positionEyebrow}</small>
      <p className="aiti-position-line">
        <b>{text.positionReached(reached)}</b>
        <span>{text.positionWalked(walked.length, LAYERS.length)} · {text.positionToBoundary(toBoundary)}</span>
      </p>
      <ol className="aiti-track" aria-hidden="true">
        {LAYERS.map((layer) => {
          const lit = walked.includes(layer.id);
          const cls = [lit ? "lit" : "", layer.id === reached ? "reached" : "", layer.id === deepest && deepest > reached ? "ahead" : ""]
            .filter(Boolean).join(" ");
          return (
            <li key={layer.id} className={cls} style={{ "--layer": layer.color } as React.CSSProperties}>
              <i />
              <span>{layer.short[language]}</span>
            </li>
          );
        })}
      </ol>
      {deepest > reached && <p className="aiti-position-note">{text.positionDeepest(deepest)}</p>}
    </div>
  );
}
