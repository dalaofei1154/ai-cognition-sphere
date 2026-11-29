"use client";

import { useState, useSyncExternalStore } from "react";
import { AUTHOR_PATH } from "./cognition-tour";
import type { PersonalRoute } from "./personal-route";
import { buildRouteTour, stationArrivalTimes, type RouteTour } from "./route-tour";

export const AUTHOR_ROUTE = buildRouteTour(AUTHOR_PATH);

/** The route a tour plays: the author's, or a visitor's own with their notes. */
export type ActiveRoute = { tour: RouteTour; personal: PersonalRoute | null };
export const AUTHOR_ACTIVE: ActiveRoute = { tour: AUTHOR_ROUTE, personal: null };

// Shared between the scene and the tour overlay. The scene reads the clock and
// the active route every frame; the overlay owns pausing and registers how a
// clicked star opens its card.
export type TourPlayback = {
  startedAtRef: { current: number };
  /** Tour seconds the clock is frozen at, or null while playing. */
  pausedAtRef: { current: number | null };
  inspectRef: { current: ((key: string) => void) | null };
  route: { current: ActiveRoute };
  subscribe: (listener: () => void) => () => void;
  notify: () => void;
};

export function useTourPlayback(startedAtRef: { current: number }): TourPlayback {
  const [playback] = useState<TourPlayback>(() => {
    const listeners = new Set<() => void>();
    return {
      startedAtRef,
      pausedAtRef: { current: null },
      inspectRef: { current: null },
      route: { current: AUTHOR_ACTIVE },
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      notify: () => listeners.forEach((listener) => listener()),
    };
  });
  return playback;
}

export function setTourRoute(playback: TourPlayback, route: ActiveRoute) {
  if (playback.route.current === route) return;
  playback.route.current = route;
  playback.notify();
}

export function useTourRoute(playback: TourPlayback) {
  const read = () => playback.route.current;
  return useSyncExternalStore(playback.subscribe, read, read);
}

export function tourSecondsAt(playback: TourPlayback, now: number) {
  return playback.pausedAtRef.current ?? (now - playback.startedAtRef.current) / 1000;
}

function currentStation(tour: RouteTour, seconds: number) {
  const wrapped = tour.pace.loop
    ? ((seconds % tour.duration) + tour.duration) % tour.duration
    : seconds;
  let index = -1;
  stationArrivalTimes(tour).forEach((arrival, station) => {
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
  const tour = () => playback.route.current.tour;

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
  const seek = (seconds: number) => {
    if (playback.pausedAtRef.current !== null) playback.pausedAtRef.current = seconds;
    else playback.startedAtRef.current = now() - seconds * 1000;
  };
  const jumpTo = (index: number) => {
    const arrivals = stationArrivalTimes(tour());
    if (!arrivals.length) return;
    seek(arrivals[Math.min(arrivals.length - 1, Math.max(0, index))]);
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
      jumpTo(currentStation(tour(), tourSecondsAt(playback, now())) + delta);
    },
    /** Plays a route again from its first frame, at a new pace if one is given. */
    restart: (route?: ActiveRoute) => {
      if (route) setTourRoute(playback, route);
      playback.pausedAtRef.current = null;
      playback.startedAtRef.current = now();
      setPaused(false);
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
    // The route itself is reset by the personal-route layer when the tour
    // ends; doing it here would also fire on React's development re-mount.
    reset: () => {
      playback.pausedAtRef.current = null;
      playback.inspectRef.current = null;
    },
  };
}
