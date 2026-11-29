"use client";

import { useEffect, useState, type RefObject } from "react";
import { CONCEPT_BY_KEY, localizedName, type Lang } from "./cognition-model";
import { AUTHOR_PATH } from "./cognition-tour";
import { CONCEPT_NOTES } from "./concept-notes";
import { buildRouteTour, routeFrameAt, stationArrivalTimes } from "./route-tour";

type TourCaptionProps = {
  language: Lang;
  startedAtRef: RefObject<number>;
};

// The caption reads the same timeline the camera does, so the words and the
// framing settle on a station together.
const ROUTE = buildRouteTour(AUTHOR_PATH);
const ARRIVALS = stationArrivalTimes(ROUTE);
const STATIONS = ROUTE.stations.length;

export default function TourCaption({ language, startedAtRef }: TourCaptionProps) {
  const [station, setStation] = useState<number | null>(null);
  const [reached, setReached] = useState(-1);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let shown: number | null = null;
    let shownReached = -1;
    const tick = () => {
      frame = window.requestAnimationFrame(tick);
      const seconds = (performance.now() - startedAtRef.current) / 1000;
      const routeFrame = routeFrameAt(
        ROUTE,
        reduceMotion ? Math.floor(seconds / 4) * 4 : seconds,
      );
      const next = routeFrame.fade < 0.4 ? routeFrame.captionStation : null;
      if (next !== shown) {
        shown = next;
        setStation(next);
      }
      const comet = routeFrame.pathProgress > 0.015
        ? Math.floor(routeFrame.pathProgress * (STATIONS - 1) + 0.02)
        : -1;
      if (comet !== shownReached) {
        shownReached = comet;
        setReached(comet);
      }
    };
    tick();
    return () => window.cancelAnimationFrame(frame);
  }, [startedAtRef]);

  // Event timestamps share performance.now()'s clock.
  const jumpTo = (index: number, at: number) => {
    startedAtRef.current = at - ARRIVALS[index] * 1000;
  };

  const key = station === null ? null : ROUTE.stations[station].key;
  const concept = key ? CONCEPT_BY_KEY.get(key) : undefined;
  const note = key ? CONCEPT_NOTES[key] : undefined;
  const pad = (value: number) => String(value).padStart(2, "0");

  return (
    <div className="tour-caption" aria-live="polite">
      <div className={concept ? "tour-caption-text visible" : "tour-caption-text"}>
        {concept && (
          <div key={concept.key} className="tour-caption-station">
            <small>{pad(station! + 1)} / {pad(STATIONS)}</small>
            <b>{localizedName(concept.name, language, concept.key)}</b>
            {note && <p>{note.plain[language]}</p>}
          </div>
        )}
      </div>
      <ol className="tour-progress" aria-label={language === "zh" ? "路线进度" : "Route progress"}>
        {ROUTE.stations.map((routeStation, index) => {
          const stationConcept = CONCEPT_BY_KEY.get(routeStation.key);
          const name = stationConcept
            ? localizedName(stationConcept.name, language, routeStation.key)
            : routeStation.key;
          const state = index === station ? "current" : index <= reached ? "passed" : "";
          return (
            <li key={routeStation.key}>
              <button
                type="button"
                className={state}
                aria-label={pad(index + 1) + " " + name}
                aria-current={index === station ? "step" : undefined}
                title={name}
                onClick={(event) => jumpTo(index, event.timeStamp)}
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
