"use client";

import { useEffect, useState } from "react";
import { CONCEPT_BY_KEY, localizedName, type Lang } from "./cognition-model";
import { CONCEPT_NOTES } from "./concept-notes";
import ConstellationCard from "./constellation-card";
import { PERSONAL_REVIEW_PACE, SHARE_PACE, buildRouteTour, routeFrameAt } from "./route-tour";
import TourInspectCard from "./tour-inspect-card";
import {
  createTourController,
  tourSecondsAt,
  useTourRoute,
  type TourPlayback,
} from "./use-tour-playback";

type TourCaptionProps = {
  language: Lang;
  playback: TourPlayback;
  onCompose: () => void;
  shared?: boolean;
  onAdmire?: () => void;
};

const COPY = {
  zh: {
    progress: "路线进度",
    pause: "暂停",
    play: "继续",
    previous: "上一站",
    next: "下一站",
    hint: "点击任意星星查看详情 · 空格暂停 · ← → 切站",
  },
  en: {
    progress: "Route progress",
    pause: "Pause",
    play: "Play",
    previous: "Previous station",
    next: "Next station",
    hint: "Click any star to read it · Space to pause · ← → to move",
  },
} as const;

export default function TourCaption({ language, playback, onCompose, shared = false, onAdmire }: TourCaptionProps) {
  const [station, setStation] = useState<number | null>(null);
  const [reached, setReached] = useState(-1);
  const [paused, setPaused] = useState(false);
  const [inspectKey, setInspectKey] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const [controller] = useState(() => createTourController(playback, setPaused, setInspectKey));
  const active = useTourRoute(playback);
  const { tour, personal } = active;
  const stations = tour.stations.length;
  const sharing = tour.pace === SHARE_PACE;
  const copy = COPY[language];

  useEffect(() => {
    controller.attach();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let shown: number | null = null;
    let shownReached = -1;
    let shownEnded = false;
    const tick = () => {
      frame = window.requestAnimationFrame(tick);
      const current = playback.route.current.tour;
      const count = current.stations.length;
      const seconds = tourSecondsAt(playback, performance.now());
      const routeFrame = routeFrameAt(
        current,
        reduceMotion ? Math.floor(seconds / 4) * 4 : seconds,
      );
      // A route that does not loop ends on its card once the camera is back out.
      const finished = !current.pace.loop && seconds >= current.duration - 0.4;
      if (finished !== shownEnded) {
        shownEnded = finished;
        setEnded(finished);
      }
      const next = routeFrame.fade < 0.4 ? routeFrame.captionStation : null;
      if (next !== shown) {
        shown = next;
        setStation(next);
      }
      const comet = routeFrame.pathProgress > 0.015
        ? Math.floor(routeFrame.pathProgress * (count - 1) + 0.02)
        : -1;
      if (comet !== shownReached) {
        shownReached = comet;
        setReached(comet);
      }
    };
    tick();

    // Capture phase, so Escape closes an open card before it can end the tour.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (controller.closeInspect()) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // A shared link plays straight through; it has no playback keys.
      if (playback.route.current.tour.pace === SHARE_PACE) return;
      if (event.key === " ") {
        if ((event.target as HTMLElement | null)?.tagName === "BUTTON") return;
        event.preventDefault();
        controller.togglePause();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        controller.step(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        controller.step(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown, true);
      controller.reset();
    };
  }, [controller, playback]);

  const key = station === null ? null : tour.stations[station]?.key ?? null;
  const concept = key ? CONCEPT_BY_KEY.get(key) : undefined;
  const note = key ? CONCEPT_NOTES[key] : undefined;
  // A visitor's own words lead; the concept's plain line is the fallback.
  const ownNote = station === null ? "" : personal?.stations[station]?.note ?? "";
  const replay = () => {
    if (!personal) return;
    controller.restart({ tour: buildRouteTour(tour.stations.map((item) => item.key), PERSONAL_REVIEW_PACE), personal });
  };
  const pad = (value: number) => String(value).padStart(2, "0");

  return (
    <>
      {inspectKey && (
        <TourInspectCard
          conceptKey={inspectKey}
          language={language}
          onClose={controller.closeInspect}
        />
      )}
      {ended && personal && (
        <ConstellationCard
          language={language}
          route={personal}
          onReplay={replay}
          onCompose={onCompose}
          shared={shared}
          onAdmire={onAdmire}
        />
      )}
      <div
        className={["tour-caption", paused && "paused", sharing && "sharing", ended && "ended"]
          .filter(Boolean).join(" ")}
      >
        <div
          className={concept ? "tour-caption-text visible" : "tour-caption-text"}
          aria-live="polite"
        >
          {concept && (
            <div key={concept.key} className="tour-caption-station">
              <small>{pad(station! + 1)} / {pad(stations)}</small>
              <b>{localizedName(concept.name, language, concept.key)}</b>
              {ownNote
                ? <p className="own-note">“{ownNote}”</p>
                : note && <p>{note.plain[language]}</p>}
            </div>
          )}
        </div>
        {!sharing && <div className="tour-controls">
          <button type="button" onClick={() => controller.step(-1)} aria-label={copy.previous}>
            ‹
          </button>
          <button
            type="button"
            className="tour-play"
            onClick={controller.togglePause}
            aria-label={paused ? copy.play : copy.pause}
            aria-pressed={paused}
          >
          </button>
          <button type="button" onClick={() => controller.step(1)} aria-label={copy.next}>
            ›
          </button>
          <ol className="tour-progress" aria-label={copy.progress}>
            {tour.stations.map((routeStation, index) => {
              const stationConcept = CONCEPT_BY_KEY.get(routeStation.key);
              const name = stationConcept
                ? localizedName(stationConcept.name, language, routeStation.key)
                : routeStation.key;
              const state = index === station
                ? "current"
                : index <= reached ? "passed" : "";
              return (
                <li key={routeStation.key + index}>
                  <button
                    type="button"
                    className={state}
                    aria-label={pad(index + 1) + " " + name}
                    aria-current={index === station ? "step" : undefined}
                    onClick={() => controller.jumpTo(index)}
                  >
                    <span className="tour-progress-tip">{pad(index + 1)} · {name}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>}
        {!sharing && <p className="tour-hint">{copy.hint}</p>}
      </div>
    </>
  );
}
