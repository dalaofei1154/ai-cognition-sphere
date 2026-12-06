"use client";

import { useEffect, useRef, useState } from "react";
import type { Lang } from "./cognition-model";
import AitiFlow from "./aiti-flow";
import { decodeRoute, routePayloadFromHash, type PersonalRoute } from "./personal-route";
import { PERSONAL_REVIEW_PACE, SHARE_PACE, buildRouteTour, type RoutePace } from "./route-tour";
import TourCaption from "./tour-caption";
import { AUTHOR_ACTIVE, setTourRoute, type TourPlayback } from "./use-tour-playback";

const COPY = {
  zh: {
    close: "关闭",
    errors: { unreadable: "这个分享链接已损坏或不完整，无法读取。" },
  },
  en: {
    close: "Close",
    errors: { unreadable: "This share link is damaged or incomplete and cannot be read." },
  },
} as const;

type PersonalRouteLayerProps = {
  language: Lang;
  playback: TourPlayback;
  touring: boolean;
  open: boolean;
  mode: "quick" | "write";
  onOpenChange: (open: boolean) => void;
  /** Enters the tour; the route has already been set when this is called. */
  onPlay: () => void;
  onExit: () => void;
  onInspect: (key: string) => void;
  onResult: (route: PersonalRoute | null) => void;
  onAdmire: () => void;
};

// Owns everything about a visitor's own route: the AITI flow, opening a
// #route= link, and handing the route to the tour.
export default function PersonalRouteLayer({
  language, playback, touring, open, mode, onOpenChange: setOpen, onPlay, onExit, onInspect, onResult, onAdmire,
}: PersonalRouteLayerProps) {
  const [linkError, setLinkError] = useState(false);
  // A route opened from someone else's link ends on an invitation to test.
  const [shared, setShared] = useState(false);
  const copy = COPY[language];
  const wasTouring = useRef(false);
  const touringRef = useRef(touring);
  useEffect(() => { touringRef.current = touring; }, [touring]);

  const play = (route: PersonalRoute, pace: RoutePace, fromLink = false) => {
    setShared(fromLink);
    setTourRoute(playback, {
      tour: buildRouteTour(route.stations.map((station) => station.key), pace),
      personal: route,
    });
    setOpen(false);
    onPlay();
  };

  // "My AITI" / "Find my AITI" on the end card leaves the tour, then opens the flow.
  const compose = () => {
    if (touringRef.current) onExit();
    setOpen(true);
  };

  // Opening a shared link plays its route straight away, at the short pace.
  useEffect(() => {
    let cancelled = false;
    const openFromHash = async () => {
      const payload = routePayloadFromHash(window.location.hash);
      if (!payload) return;
      const decoded = await decodeRoute(payload);
      if (cancelled) return;
      if (decoded.ok) play(decoded.route, SHARE_PACE, true);
      else setLinkError(true);
    };
    void openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", openFromHash);
    };
  // `play` only reads refs and stable setters.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playback]);

  // Leaving the tour hands the scene back to the default route, and drops a
  // shared route from the address bar so a reload does not replay it.
  useEffect(() => {
    const ended = wasTouring.current && !touring;
    wasTouring.current = touring;
    if (!ended) return;
    setTourRoute(playback, AUTHOR_ACTIVE);
    if (routePayloadFromHash(window.location.hash)) {
      const url = new URL(window.location.href);
      url.hash = "";
      window.history.replaceState(window.history.state, "", url);
    }
  }, [touring, playback]);

  return (
    <>
      {touring && <TourCaption language={language} playback={playback} onCompose={compose} shared={shared}
        onAdmire={shared ? undefined : () => { onExit(); onAdmire(); }} />}
      {linkError && !touring && (
        <p className="route-link-error" role="alert">
          {copy.errors.unreadable}
          <button type="button" onClick={() => setLinkError(false)} aria-label={copy.close}>×</button>
        </p>
      )}
      <AitiFlow
        language={language}
        open={open}
        mode={mode}
        onClose={() => setOpen(false)}
        onPlay={(route) => play(route, PERSONAL_REVIEW_PACE)}
        onInspect={(key) => { setOpen(false); onInspect(key); }}
        onResult={onResult}
        onAdmire={() => { setOpen(false); onAdmire(); }}
      />
    </>
  );
}
