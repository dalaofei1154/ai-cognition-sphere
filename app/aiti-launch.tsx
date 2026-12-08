"use client";

import { useEffect, useMemo, useState, type RefObject } from "react";
import type { Lang } from "./cognition-model";
import type { PersonalRoute } from "./personal-route";
import { buildRouteTour, PERSONAL_REVIEW_PACE } from "./route-tour";
import { AUTHOR_ACTIVE, setTourRoute, type TourPlayback } from "./use-tour-playback";

const COPY = {
  zh: { quick: "30 秒测我的 AITI", quickNote: "勾选做过的事，直接出结果", start: "写经历，让 AI 精确定位", dive: "从表层潜到边界", diveStop: "停止下潜", diveNote: (n: number) => `正在下潜 · 第 ${n} / 8 层`, revisit: "回到我的 AITI", browse: "直接逛星图", back: "← 回到我的 AITI", lit: "你点亮了这颗星", play: "播放我的路线", mine: "我的 AITI", test: "测我的 AITI", admire: "欣赏我的星路", leave: "结束欣赏", admireLabel: "我的星路", admireFallback: "我的 AI 星路", admireText: (n: number) => `你点亮的 ${n} 颗星连成了这条路。拖动旋转，滚轮缩放，从任意角度看它。` },
  en: { quick: "Find my AITI in 30 seconds", quickNote: "Tick what you have done, get a result", start: "Write my story for a precise reading", dive: "Dive from surface to boundary", diveStop: "Stop diving", diveNote: (n: number) => `Diving · layer ${n} of 8`, revisit: "Back to my AITI", browse: "Just explore", back: "← Back to my AITI", lit: "You lit this star", play: "Play my route", mine: "My AITI", test: "Find my AITI", admire: "Admire my route", leave: "Stop admiring", admireLabel: "My route", admireFallback: "My AI route", admireText: (n: number) => `The ${n} stars you lit, joined into one route. Drag to turn it, scroll to zoom, and look from any side.` },
} as const;

// The homepage offers three ways in, by how much the visitor wants to give:
// tick a list (30 seconds), write a story for their own AI to read (minutes),
// or give nothing and watch the eight layers go by.
export function AitiLaunch({ language, hasResult, onQuick, onStart, onDive, onBrowse }: {
  language: Lang; hasResult: boolean; onQuick: () => void; onStart: () => void; onDive: () => void; onBrowse: () => void;
}) {
  const copy = COPY[language];
  if (hasResult) {
    return (
      <div className="aiti-launch-row">
        <button type="button" className="aiti-launch" onClick={onStart}>
          {copy.revisit}<span aria-hidden="true">→</span>
        </button>
        <button type="button" className="aiti-browse" onClick={onDive}>{copy.dive}</button>
        <button type="button" className="aiti-browse" onClick={onBrowse}>{copy.browse}</button>
      </div>
    );
  }
  return (
    <div className="aiti-launch-row">
      <button type="button" className="aiti-launch" onClick={onQuick}>
        <span className="aiti-launch-text">{copy.quick}<small>{copy.quickNote}</small></span>
        <span aria-hidden="true">→</span>
      </button>
      <button type="button" className="aiti-secondary aiti-write" onClick={onStart}>{copy.start}</button>
      <div className="aiti-launch-minor">
        <button type="button" className="aiti-browse" onClick={onDive}>{copy.dive}</button>
        <button type="button" className="aiti-browse" onClick={onBrowse}>{copy.browse}</button>
      </div>
    </div>
  );
}

// The auto-dive: one layer every DIVE_STEP_MS, from the surface to the
// boundary, through the same depth target the wheel drives, so each layer's
// arrival line appears as it would for a scrolling visitor. The visitor's own
// wheel, drag or Escape, or opening anything else, hands control back.
const DIVE_STEP_MS = 4200;
export function useAutoDive(
  depthTargetRef: { current: number }, sceneRef: RefObject<HTMLElement | null>, interrupted: boolean,
  /** Moves the view to layer 1 before the first step. */
  begin: () => void,
) {
  const [diving, setDiving] = useState(false);
  useEffect(() => {
    if (!diving) return;
    const timer = window.setInterval(() => {
      const next = Math.round(depthTargetRef.current) + 1;
      if (next > 8) setDiving(false);
      else depthTargetRef.current = next;
    }, DIVE_STEP_MS);
    const stop = () => setDiving(false);
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") stop(); };
    const scene = sceneRef.current;
    scene?.addEventListener("wheel", stop, { capture: true, passive: true });
    scene?.addEventListener("pointerdown", stop, { capture: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearInterval(timer);
      scene?.removeEventListener("wheel", stop, { capture: true });
      scene?.removeEventListener("pointerdown", stop, { capture: true });
      window.removeEventListener("keydown", onKey);
    };
  }, [diving, depthTargetRef, sceneRef]);
  if (diving && interrupted) setDiving(false);
  return { on: diving, start: () => { begin(); setDiving(true); }, stop: () => setDiving(false) };
}

/** Shown while the auto-dive runs; any wheel, drag or this button ends it. */
export function DiveBar({ language, layer, onStop }: { language: Lang; layer: number; onStop: () => void }) {
  const copy = COPY[language];
  return (
    <div className="dive-bar" role="status">
      <span>{copy.diveNote(Math.max(1, layer))}</span>
      <button type="button" onClick={onStop}>{copy.diveStop}</button>
    </div>
  );
}

// Shown on a concept's reading panel once the visitor has a result.
export function AitiReturn({ language, route, conceptKey, onReturn }: {
  language: Lang; route: PersonalRoute; conceptKey: string; onReturn: () => void;
}) {
  const copy = COPY[language];
  return (
    <button type="button" className="aiti-return" onClick={onReturn}>
      {copy.back}
      {route.stations.some((station) => station.key === conceptKey) && <em>{copy.lit}</em>}
    </button>
  );
}

// On the controls bar the visitor's own route takes the place the author's
// tour used to hold. Before a test there is nothing to play.
export function AitiControls({ language, hasResult, touring, showTest, admiring, playRef, onPlay, onOpen, onAdmire }: {
  language: Lang; hasResult: boolean; touring: boolean; showTest: boolean; admiring: boolean;
  playRef: RefObject<HTMLButtonElement | null>; onPlay: () => void; onOpen: () => void; onAdmire: (on: boolean) => void;
}) {
  const copy = COPY[language];
  return (
    <>
      {hasResult && (
        <button className={admiring ? "admire-trigger on" : "admire-trigger"} aria-pressed={admiring} onClick={() => onAdmire(!admiring)}>
          {admiring ? copy.leave : copy.admire}
        </button>
      )}
      {hasResult && (
        <button ref={playRef} className="tour-trigger" onClick={onPlay} aria-pressed={touring}>{copy.play}</button>
      )}
      {(hasResult || showTest) && (
        <button className="route-compose-trigger" onClick={onOpen}>{hasResult ? copy.mine : copy.test}</button>
      )}
    </>
  );
}

/** Insight-card wording while the visitor admires their route. */
export function admireCopy(language: Lang, route: PersonalRoute) {
  const copy = COPY[language];
  return { label: copy.admireLabel, title: route.title || copy.admireFallback, text: copy.admireText(route.stations.length) };
}

// While admiring, the path view draws the visitor's route instead of the
// author's: the same highlight, flow and labels, on their own stars. The
// route layer hands the scene back to the author route after a tour; this runs
// after it (parent effects follow child effects), so admiring wins.
export const personalActive = (route: PersonalRoute) => ({
  tour: buildRouteTour(route.stations.map((station) => station.key), PERSONAL_REVIEW_PACE),
  personal: route,
});

export function useAdmireRoute(playback: TourPlayback, route: PersonalRoute | null, admiring: boolean, touring: boolean) {
  const active = useMemo(() => route && personalActive(route), [route]);
  useEffect(() => {
    if (touring) return;
    setTourRoute(playback, admiring && active ? active : AUTHOR_ACTIVE);
  }, [playback, active, admiring, touring]);
}
