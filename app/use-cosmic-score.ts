"use client";

import { useEffect, useRef, useState } from "react";
import { CosmicScore } from "./cosmic-score";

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
  const [soundOn, setSoundOn] = useState(false);
  const scoreRef = useRef<CosmicScore | null>(null);

  const toggleSound = () => {
    const score = scoreRef.current ?? new CosmicScore();
    scoreRef.current = score;
    if (score.isRunning) {
      score.stop();
      setSoundOn(false);
    } else {
      // Browsers block audio until a gesture, so the opening music would always
      // arrive too late. Replay the sphere's entrance alongside it, but only from
      // the overview: mid-reading it would yank the view away.
      if (atOverview) entranceReplayRef.current += 1;
      const withEntrance = atOverview;
      void score.start(withEntrance).then(() => setSoundOn(score.isRunning));
    }
  };

  useEffect(() => {
    scoreRef.current?.setDepth(depth);
  }, [depth, soundOn]);

  useEffect(() => {
    if (selectedKey) scoreRef.current?.chime();
  }, [selectedKey]);

  useEffect(() => () => scoreRef.current?.dispose(), []);

  return { soundOn, toggleSound };
}
