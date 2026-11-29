"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CONCEPT_BY_KEY, localizedName, type Lang } from "./cognition-model";
import {
  ROUTE_MAX_STATIONS,
  ROUTE_MIN_STATIONS,
  buildRoutePrompt,
  decodeRoute,
  parseRoute,
  routePayloadFromHash,
  type PersonalRoute,
  type SkipReason,
} from "./personal-route";
import { PERSONAL_REVIEW_PACE, SHARE_PACE, buildRouteTour, type RoutePace } from "./route-tour";
import TourCaption from "./tour-caption";
import { AUTHOR_ACTIVE, setTourRoute, type TourPlayback } from "./use-tour-playback";

const COPY = {
  zh: {
    title: "生成你的 AI 路径",
    close: "关闭",
    step1: "1 · 复制提示词，发给你常用的 AI（ChatGPT、Claude、Kimi 等都可以），在末尾写上你用 AI 的经历。",
    copyPrompt: "复制提示词",
    promptCopied: "已复制",
    promptManual: "浏览器不允许自动复制，请手动全选下面的提示词：",
    step2: "2 · 把 AI 回复的整段内容粘贴到这里。",
    placeholder: "ACS-PATH 1\ntitle: …\n1:CHATBOT | …",
    privacy: "你的经历只发给你自己的 AI；本站不上传、不保存任何内容。",
    play: "播放我的路径",
    stations: (count: number) => `识别出 ${count} 站`,
    untitled: "（未写标题）",
    truncated: "部分标题或备注过长，已截断。",
    skippedTitle: (count: number) => `跳过了 ${count} 行：`,
    reasons: {
      format: "格式不对",
      unknown: "不是球体里的概念",
      duplicate: "与上一站重复，已合并",
      limit: `超过 ${ROUTE_MAX_STATIONS} 站上限`,
    } satisfies Record<SkipReason, string>,
    errors: {
      "missing-header": "没找到第一行 ACS-PATH 1。请把 AI 的回复整段粘贴进来。",
      "too-few": (found: number) => `只识别出 ${found} 站，至少需要 ${ROUTE_MIN_STATIONS} 站。`,
      unreadable: "这个分享链接已损坏或不完整，无法读取。",
    },
    line: (line: number) => `第 ${line} 行`,
  },
  en: {
    title: "Map your AI path",
    close: "Close",
    step1: "1 · Copy the prompt, send it to whichever AI you use (ChatGPT, Claude, Gemini and so on), and add your experience at the end.",
    copyPrompt: "Copy prompt",
    promptCopied: "Copied",
    promptManual: "The browser blocked copying. Select the prompt below and copy it by hand:",
    step2: "2 · Paste the AI's whole reply here.",
    placeholder: "ACS-PATH 1\ntitle: …\n1:CHATBOT | …",
    privacy: "Your story goes only to your own AI. This site uploads and stores nothing.",
    play: "Play my path",
    stations: (count: number) => `${count} stations found`,
    untitled: "(no title)",
    truncated: "Some titles or notes were too long and were shortened.",
    skippedTitle: (count: number) => `Skipped ${count} lines:`,
    reasons: {
      format: "not in the expected format",
      unknown: "not a concept in the sphere",
      duplicate: "same as the previous station, merged",
      limit: `over the ${ROUTE_MAX_STATIONS}-station limit`,
    } satisfies Record<SkipReason, string>,
    errors: {
      "missing-header": "No ACS-PATH 1 line found. Paste the AI's whole reply.",
      "too-few": (found: number) => `Only ${found} stations found; a route needs at least ${ROUTE_MIN_STATIONS}.`,
      unreadable: "This share link is damaged or incomplete and cannot be read.",
    },
    line: (line: number) => `Line ${line}`,
  },
} as const;

type PersonalRouteLayerProps = {
  language: Lang;
  playback: TourPlayback;
  touring: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Enters the tour; the route has already been set when this is called. */
  onPlay: () => void;
  onExit: () => void;
};

// Owns everything about a visitor's own route: the prompt panel, the paste
// check, opening a #route= link, and handing the route to the tour.
export default function PersonalRouteLayer({
  language, playback, touring, open, onOpenChange: setOpen, onPlay, onExit,
}: PersonalRouteLayerProps) {
  const [pasted, setPasted] = useState("");
  const [promptState, setPromptState] = useState<"idle" | "copied" | "manual">("idle");
  const [linkError, setLinkError] = useState(false);
  const copy = COPY[language];
  const prompt = useMemo(() => buildRoutePrompt(language), [language]);
  const result = useMemo(() => (pasted.trim() ? parseRoute(pasted) : null), [pasted]);
  const wasTouring = useRef(false);
  const touringRef = useRef(touring);
  useEffect(() => { touringRef.current = touring; }, [touring]);

  const play = (route: PersonalRoute, pace: RoutePace) => {
    setTourRoute(playback, {
      tour: buildRouteTour(route.stations.map((station) => station.key), pace),
      personal: route,
    });
    setOpen(false);
    onPlay();
  };

  // "Map mine" on the end card leaves the tour, then opens the panel.
  const compose = () => {
    if (touringRef.current) onExit();
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen]);

  // Opening a shared link plays its route straight away, at the short pace.
  useEffect(() => {
    let cancelled = false;
    const openFromHash = async () => {
      const payload = routePayloadFromHash(window.location.hash);
      if (!payload) return;
      const decoded = await decodeRoute(payload);
      if (cancelled) return;
      if (decoded.ok) play(decoded.route, SHARE_PACE);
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

  // Leaving the tour hands the scene back to the author route, and drops a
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

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setPromptState("copied");
      window.setTimeout(() => setPromptState("idle"), 1800);
    } catch {
      setPromptState("manual");
    }
  };

  const nameOf = (key: string) => {
    const concept = CONCEPT_BY_KEY.get(key);
    return concept ? localizedName(concept.name, language, key) : key;
  };

  return (
    <>
      {touring && <TourCaption language={language} playback={playback} onCompose={compose} />}
      {linkError && !touring && (
        <p className="route-link-error" role="alert">
          {copy.errors.unreadable}
          <button type="button" onClick={() => setLinkError(false)} aria-label={copy.close}>×</button>
        </p>
      )}
      {open && (
        <div className="route-compose" role="dialog" aria-modal="true" aria-label={copy.title}>
          <div className="route-compose-head">
            <h2>{copy.title}</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label={copy.close}>×</button>
          </div>
          <p>{copy.step1}</p>
          <button type="button" className="route-compose-copy" onClick={copyPrompt}>
            {promptState === "copied" ? copy.promptCopied : copy.copyPrompt}
          </button>
          {promptState === "manual" && (
            <label className="route-compose-manual">
              <span>{copy.promptManual}</span>
              <textarea readOnly value={prompt} rows={4} onFocus={(event) => event.currentTarget.select()} />
            </label>
          )}
          <label className="route-compose-paste">
            <span>{copy.step2}</span>
            <textarea
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              placeholder={copy.placeholder}
              rows={7}
              spellCheck={false}
            />
          </label>
          <small className="route-compose-privacy">{copy.privacy}</small>
          {result && (
            <div className="route-compose-result" aria-live="polite">
              {result.ok ? (
                <>
                  <b>{result.route.title || copy.untitled}</b>
                  <span>{copy.stations(result.route.stations.length)}</span>
                  <ol>
                    {result.route.stations.map((station, index) => (
                      <li key={station.key + index}>
                        <em>{nameOf(station.key)}</em>
                        {station.note && <span>{station.note}</span>}
                      </li>
                    ))}
                  </ol>
                  {result.truncated && <p>{copy.truncated}</p>}
                </>
              ) : (
                <p className="route-compose-error">
                  {result.error === "too-few"
                    ? copy.errors["too-few"](result.found)
                    : copy.errors[result.error]}
                </p>
              )}
              {result.skipped.length > 0 && (
                <div className="route-compose-skipped">
                  <small>{copy.skippedTitle(result.skipped.length)}</small>
                  <ul>
                    {result.skipped.map((line) => (
                      <li key={line.line}>
                        {copy.line(line.line)} · {copy.reasons[line.reason]} · <code>{line.text}</code>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          <button
            type="button"
            className="route-compose-play"
            disabled={!result?.ok}
            onClick={() => result?.ok && play(result.route, PERSONAL_REVIEW_PACE)}
          >
            {copy.play}
          </button>
        </div>
      )}
    </>
  );
}
