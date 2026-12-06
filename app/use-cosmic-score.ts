"use client";

import { useEffect, useSyncExternalStore } from "react";
import { sharedScore } from "./cosmic-score";

/** Whether sound is on, for any component. */
export function useSoundOn() {
  const score = sharedScore();
  return useSyncExternalStore(score.subscribe, () => score.isRunning, () => false);
}

// Owns the generative score: it starts only from the reader's click, follows the
// depth they have reached, and chimes softly when they open a concept.
export function useCosmicScore({
  activeLayer,
  selectedKey,
  atOverview,
  entranceReplayRef,
}: {
  activeLayer: number;
  selectedKey: string | null;
  atOverview: boolean;
  entranceReplayRef: { current: number };
}) {
  // The score follows the active layer, or the layer of the concept being read.
  const depth = selectedKey ? Number(selectedKey.split(":")[0]) || 0 : activeLayer;
  const soundOn = useSoundOn();

  const toggleSound = () => {
    const score = sharedScore();
    if (score.isRunning) {
      score.stop();
    } else {
      // Browsers block audio until a gesture, so the opening music would always
      // arrive too late. Replay the sphere's entrance alongside it, but only from
      // the overview: mid-reading it would yank the view away.
      if (atOverview) entranceReplayRef.current += 1;
      const withEntrance = atOverview;
      void score.start(withEntrance);
    }
  };

  useEffect(() => {
    sharedScore().setDepth(depth);
  }, [depth, soundOn]);

  useEffect(() => {
    if (selectedKey) sharedScore().chime();
  }, [selectedKey]);

  // The score is shared, so leaving the page only fades it out.
  useEffect(() => () => sharedScore().stop(), []);

  return { soundOn, toggleSound };
}
