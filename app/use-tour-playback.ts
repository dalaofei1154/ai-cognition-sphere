"use client";

import { useState } from "react";
import { AUTHOR_PATH } from "./cognition-tour";
import { buildRouteTour, stationArrivalTimes } from "./route-tour";

export const AUTHOR_ROUTE = buildRouteTour(AUTHOR_PATH);
const ARRIVALS = stationArrivalTimes(AUTHOR_ROUTE);

// Shared between the scene and the tour overlay. The scene reads the clock;
// the overlay owns pausing and registers how a clicked star opens its card.
export type TourPlayback = {
  startedAtRef: { current: number };
  /** Tour seconds the clock is frozen at, or null while playing. */
  pausedAtRef: { current: number | null };
  inspectRef: { current: ((key: string) => void) | null };
};

export function useTourPlayback(startedAtRef: { current: number }): TourPlayback {
  const [playback] = useState<TourPlayback>(() => ({
    startedAtRef,
    pausedAtRef: { current: null },
    inspectRef: { current: null },
  }));
  return playback;
}

export function tourSecondsAt(playback: TourPlayback, now: number) {
  return playback.pausedAtRef.current ?? (now - playback.startedAtRef.current) / 1000;
}

function currentStation(seconds: number) {
  const wrapped = ((seconds % AUTHOR_ROUTE.duration) + AUTHOR_ROUTE.duration)
    % AUTHOR_ROUTE.duration;
  let index = -1;
  ARRIVALS.forEach((arrival, station) => {
    if (arrival <= wrapped + 0.05) index = station;
  });
  return index;
}

export type TourController = ReturnType<typeof createTourController>;

// Created once per tour. Everything it touches is a ref or a state setter, so
// its functions stay valid for the overlay's whole lifetime.
export function createTourController(
  playback: TourPlayback,
  setPaused: (paused: boolean) => void,
  setInspectKey: (key: string | null) => void,
) {
  let inspecting: string | null = null;
  let resumeOnClose = false;
  const now = () => performance.now();

  const pause = () => {
    if (playback.pausedAtRef.current !== null) return;
    playback.pausedAtRef.current = tourSecondsAt(playback, now());
    setPaused(true);
  };
  const resume = () => {
    const at = playback.pausedAtRef.current;
    if (at === null) return;
    playback.startedAtRef.current = now() - at * 1000;
    playback.pausedAtRef.current = null;
    setPaused(false);
  };
  const jumpTo = (index: number) => {
    const at = ARRIVALS[Math.min(ARRIVALS.length - 1, Math.max(0, index))];
    if (playback.pausedAtRef.current !== null) playback.pausedAtRef.current = at;
    else playback.startedAtRef.current = now() - at * 1000;
  };

  const inspect = (key: string) => {
    if (inspecting === null) resumeOnClose = playback.pausedAtRef.current === null;
    inspecting = key;
    pause();
    setInspectKey(key);
  };

  return {
    /** Lets the scene route star clicks to this tour's reading card. */
    attach: () => {
      playback.inspectRef.current = inspect;
    },
    togglePause: () => (playback.pausedAtRef.current === null ? pause() : resume()),
    jumpTo,
    step: (delta: number) => {
      jumpTo(currentStation(tourSecondsAt(playback, now())) + delta);
    },
    // Reading a concept holds the tour where it is; closing the card picks it
    // back up only if it was playing when the reader stopped.
    inspect,
    closeInspect: () => {
      if (inspecting === null) return false;
      inspecting = null;
      setInspectKey(null);
      if (resumeOnClose) resume();
      resumeOnClose = false;
      return true;
    },
    reset: () => {
      playback.pausedAtRef.current = null;
      playback.inspectRef.current = null;
    },
  };
}
