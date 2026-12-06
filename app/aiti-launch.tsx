"use client";

import { useEffect, useMemo, type RefObject } from "react";
import type { Lang } from "./cognition-model";
import type { PersonalRoute } from "./personal-route";
import { buildRouteTour, PERSONAL_REVIEW_PACE } from "./route-tour";
import { AUTHOR_ACTIVE, setTourRoute, type TourPlayback } from "./use-tour-playback";

const COPY = {
  zh: { start: "写下我的经历", revisit: "回到我的 AITI", browse: "直接逛星图", back: "← 回到我的 AITI", lit: "你点亮了这颗星", play: "播放我的路线", mine: "我的 AITI", test: "测我的 AITI", admire: "欣赏我的星路", leave: "结束欣赏", admireLabel: "我的星路", admireFallback: "我的 AI 星路", admireText: (n: number) => `你点亮的 ${n} 颗星连成了这条路。拖动旋转，滚轮缩放，从任意角度看它。` },
  en: { start: "Write my story", revisit: "Back to my AITI", browse: "Just explore", back: "← Back to my AITI", lit: "You lit this star", play: "Play my route", mine: "My AITI", test: "Find my AITI", admire: "Admire my route", leave: "Stop admiring", admireLabel: "My route", admireFallback: "My AI route", admireText: (n: number) => `The ${n} stars you lit, joined into one route. Drag to turn it, scroll to zoom, and look from any side.` },
} as const;

// The homepage's main entry belongs to the visitor: their story first, the
// open sphere second.
export function AitiLaunch({ language, hasResult, onStart, onBrowse }: {
  language: Lang; hasResult: boolean; onStart: () => void; onBrowse: () => void;
}) {
  const copy = COPY[language];
  return (
    <div className="aiti-launch-row">
      <button type="button" className="aiti-launch" onClick={onStart}>
        {hasResult ? copy.revisit : copy.start}<span aria-hidden="true">→</span>
      </button>
      <button type="button" className="aiti-browse" onClick={onBrowse}>{copy.browse}</button>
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
