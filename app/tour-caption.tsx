"use client";

import { useEffect, useState, type RefObject } from "react";
import { CONCEPT_BY_KEY, localizedName, type Lang } from "./cognition-model";
import { AUTHOR_PATH, TOUR_BEATS, TOUR_DURATION, tourFrameAt } from "./cognition-tour";
import { CONCEPT_NOTES } from "./concept-notes";

type TourCaptionProps = {
  language: Lang;
  startedAtRef: RefObject<number>;
};

const STATIONS = AUTHOR_PATH.length;

// The first moment the comet reaches each station, so a progress dot can
// jump the tour straight there.
function stationTimes() {
  const times = new Array<number>(STATIONS).fill(TOUR_DURATION);
  let station = 0;
  for (let seconds = 0; seconds < TOUR_DURATION && station < STATIONS; seconds += 0.05) {
    const reached = tourFrameAt(seconds).pathProgress * (STATIONS - 1);
    while (station < STATIONS && reached >= station - 0.02) {
      times[station] = seconds;
      station += 1;
    }
  }
  return times;
}
const STATION_TIMES = stationTimes();
const STATION_INDEX = new Map<string, number>(AUTHOR_PATH.map((key, index) => [key, index]));

// Fifty stations in a minute is about one per second, too fast to read. The
// caption follows the authored beats instead (about four seconds each) and
// names the station the camera is settling on, announced slightly early.
function captionStation(seconds: number) {
  const wrapped = ((seconds % TOUR_DURATION) + TOUR_DURATION) % TOUR_DURATION;
  let beat = TOUR_BEATS[0];
  for (const candidate of TOUR_BEATS) {
    if (candidate.at <= wrapped + 1.2) beat = candidate;
  }
  return beat.pathKey ? STATION_INDEX.get(beat.pathKey) ?? null : null;
}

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
      const tourFrame = tourFrameAt(reduceMotion ? Math.floor(seconds / 4) * 4 : seconds);
      const next = tourFrame.fade < 0.4 ? captionStation(seconds) : null;
      const comet = tourFrame.pathProgress > 0.015
        ? Math.floor(tourFrame.pathProgress * (STATIONS - 1) + 0.02)
        : -1;
      if (comet !== shownReached) {
        shownReached = comet;
        setReached(comet);
      }
      if (next !== shown) {
        shown = next;
        setStation(next);
      }
    };
    tick();
    return () => window.cancelAnimationFrame(frame);
  }, [startedAtRef]);

  // Event timestamps share performance.now()'s clock.
  const jumpTo = (index: number, at: number) => {
    startedAtRef.current = at - STATION_TIMES[index] * 1000;
  };

  const key = station === null ? null : AUTHOR_PATH[station];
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
        {AUTHOR_PATH.map((stationKey, index) => {
          const stationConcept = CONCEPT_BY_KEY.get(stationKey);
          const name = stationConcept
            ? localizedName(stationConcept.name, language, stationKey)
            : stationKey;
          const state = index === station ? "current" : index <= reached ? "passed" : "";
          return (
            <li key={stationKey}>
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
