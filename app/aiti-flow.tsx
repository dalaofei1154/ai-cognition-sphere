"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CONCEPT_BY_KEY, localizedName, type Lang } from "./cognition-model";
import { AITI_COPY, SAMPLE_REPLY } from "./aiti-copy";
import { TOTAL_STARS, readRoute } from "./aiti";
import { BADGE_COPY, BADGE_LINE, LINE_COPY, RANK_COPY, RARITY_COPY, STYLE_COPY } from "./archetype-copy";
import { ShareLinkButton, StarChart } from "./constellation-card";
import { ROUTE_MIN_STATIONS, parseRoute, type PersonalRoute } from "./personal-route";
import { STORY_INTERPRETER } from "./story-interpreter";
import { AitiGallery, DepthTrack, PosterButton, Sigil } from "./aiti-extras";
import { sharedScore } from "./cosmic-score";
import { useSoundOn } from "./use-cosmic-score";
import { QUICK_ITEMS, quickReply } from "./aiti-quick";

// The visitor's whole test: write a story, carry it to their own AI as a
// "signal", paste the "echo" back, watch the stars light, read the AITI.
// Drafts live in sessionStorage so a phone that reloads the tab after a trip
// to the AI app does not lose them; closing the tab clears everything.

type Step = "quick" | "write" | "signal" | "receive" | "ignite" | "result";
const STORE = "acs-aiti-v1";
const STAR_MS = 1800;
const FORM_MS = 1500;
const TYPE_MS = 32;

type Saved = { step: Step; story: string; reply: string; omitted: string[] };

function load(): Saved | null {
  try {
    const raw = window.sessionStorage.getItem(STORE);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<Saved>;
    const steps: Step[] = ["write", "signal", "receive", "result"];
    return {
      step: steps.includes(saved.step as Step) ? saved.step as Step : "write",
      story: typeof saved.story === "string" ? saved.story.slice(0, 1200) : "",
      reply: typeof saved.reply === "string" ? saved.reply.slice(0, 20000) : "",
      omitted: Array.isArray(saved.omitted) ? saved.omitted.filter((key) => typeof key === "string") : [],
    };
  } catch {
    return null;
  }
}

type Props = {
  language: Lang;
  open: boolean;
  /** Which entry opened the flow: the 30-second checklist or a written story. */
  mode: "quick" | "write";
  onClose: () => void;
  onPlay: (route: PersonalRoute) => void;
  onInspect: (key: string) => void;
  /** The visitor's current route, or null when they have none yet. */
  onResult: (route: PersonalRoute | null) => void;
  /** Close the flow and show the route on the sphere to turn freely. */
  onAdmire: () => void;
};

export default function AitiFlow({ language, open, mode, onClose, onPlay, onInspect, onResult, onAdmire }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const textfield = useRef<HTMLTextAreaElement>(null);
  const [step, setStep] = useState<Step>("write");
  const [story, setStory] = useState("");
  const [reply, setReply] = useState("");
  const [omitted, setOmitted] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [restored, setRestored] = useState(false);
  const [replace, setReplace] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">("idle");
  const [adjusting, setAdjusting] = useState(false);
  const [clock, setClock] = useState(0);
  const text = AITI_COPY[language];
  const soundOn = useSoundOn();
  const toggleSound = () => {
    const score = sharedScore();
    if (score.isRunning) score.stop();
    else void score.start(false);
  };

  const parsed = useMemo(() => (reply.trim() ? parseRoute(reply) : null), [reply]);
  const fullRoute = parsed?.ok ? parsed.route : null;
  const route = useMemo<PersonalRoute | null>(() => {
    if (!fullRoute) return null;
    const stations = fullRoute.stations.filter((station) => !omitted.includes(station.key));
    return stations.length ? { title: fullRoute.title, stations } : null;
  }, [fullRoute, omitted]);
  const reading = useMemo(() => (route ? readRoute(route) : null), [route]);
  const prompt = useMemo(() => (
    STORY_INTERPRETER.kind === "relay" ? STORY_INTERPRETER.prompt(story, language) : ""
  ), [story, language]);

  // Restore after mount; reading storage during render would not match the
  // server-rendered markup.
  useEffect(() => {
    const restore = () => {
      const saved = load();
      if (saved) {
        setStory(saved.story);
        setReply(saved.reply);
        setOmitted(saved.omitted);
        setStep(saved.step === "result" && !parseRoute(saved.reply).ok ? "receive" : saved.step);
      }
      setRestored(true);
    };
    restore();
  }, []);

  useEffect(() => {
    if (!restored) return;
    try {
      const saved: Saved = { step: step === "ignite" ? "result" : step, story, reply, omitted };
      window.sessionStorage.setItem(STORE, JSON.stringify(saved));
    } catch {
      // Private mode or a full quota: the flow still works, it just won't survive a reload.
    }
  }, [restored, step, story, reply, omitted]);

  const hasResult = restored && (step === "result" || step === "ignite") && route !== null;
  useEffect(() => {
    onResult(hasResult ? route : null);
  // onResult is a state setter from the parent.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasResult, route]);

  // The entry button that opened the flow chooses its first step; an existing
  // result wins. Adjusted during render, when `open` changes.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && step !== "result" && step !== "ignite") setStep(mode);
  }

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      window.requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
    } else if (!open && element.open) {
      element.close();
    }
  }, [open]);

  // The ignition clock. Everything on screen during the sequence is derived
  // from elapsed time, so skipping is just jumping the clock to the end.
  const stars = fullRoute?.stations.length ?? 0;
  const igniteEnd = stars * STAR_MS + FORM_MS;
  useEffect(() => {
    if (step !== "ignite") return;
    const started = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - started;
      if (elapsed >= igniteEnd) {
        window.clearInterval(timer);
        setStep("result");
        window.requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
      } else {
        setClock(elapsed);
      }
    }, TYPE_MS);
    return () => window.clearInterval(timer);
  }, [step, igniteEnd]);

  // Sound and touch follow the ignition clock: one tone (and on phones one
  // tick) per star, a rise while the type forms, a bloom when it appears.
  const igniteShown = step === "ignite" ? Math.min(stars, Math.floor(clock / STAR_MS) + 1) : 0;
  const igniteForming = step === "ignite" && clock >= stars * STAR_MS;
  useEffect(() => {
    if (!igniteShown || !fullRoute) return;
    const station = fullRoute.stations[igniteShown - 1];
    sharedScore().igniteStar(CONCEPT_BY_KEY.get(station.key)?.layer.id ?? 1, igniteShown - 1);
    navigator.vibrate?.(8);
  // Only a new star should sound.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [igniteShown]);
  useEffect(() => {
    if (igniteForming) sharedScore().forming(FORM_MS / 1000);
  }, [igniteForming]);
  const previousStep = useRef<Step>(step);
  useEffect(() => {
    if (step === "result" && previousStep.current === "ignite" && reading) {
      sharedScore().reveal(reading.archetype.rarity);
      navigator.vibrate?.([14, 60, 24]);
    }
    previousStep.current = step;
  // The reveal belongs to the step change, not to later edits of the route.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const finishIgnite = () => {
    setStep("result");
    window.requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  };

  const focusHeading = () => window.requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  const go = (next: Step) => {
    setStep(next);
    setAdjusting(false);
    setCopyState("idle");
    focusHeading();
  };

  const ignite = () => {
    setOmitted([]);
    setClock(0);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    go(reduce ? "result" : "ignite");
  };

  const receive = (value: string) => {
    setReply(value);
    if (parseRoute(value).ok) {
      sharedScore().echo();
      window.setTimeout(ignite, 650);
    }
  };

  const copySignal = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopyState("copied");
      sharedScore().transmit();
    } catch {
      setCopyState("manual");
    }
  };

  const pasteReply = async () => {
    try {
      const value = await navigator.clipboard.readText();
      if (value.trim()) receive(value);
    } catch {
      document.querySelector<HTMLTextAreaElement>(".aiti-echo")?.focus();
    }
  };

  const setExample = () => {
    setStory(text.sampleText);
    setReplace(false);
    textfield.current?.focus();
  };

  const lightPicked = () => {
    setReply(quickReply(picked, language));
    sharedScore().echo();
    window.setTimeout(ignite, 300);
  };

  const restart = () => {
    setReply("");
    setOmitted([]);
    setPicked([]);
    go(mode);
    window.requestAnimationFrame(() => textfield.current?.focus());
  };

  const nameOf = (key: string) => {
    const concept = CONCEPT_BY_KEY.get(key);
    return concept ? localizedName(concept.name, language, key) : key;
  };

  const eyebrow = {
    quick: text.quickEyebrow,
    write: text.writeEyebrow,
    signal: text.signalEyebrow,
    receive: text.receiveEyebrow,
    ignite: text.igniteEyebrow,
    result: text.resultEyebrow,
  }[step];
  const title = {
    quick: text.quickTitle,
    write: text.writeTitle,
    signal: text.signalTitle,
    receive: text.receiveTitle,
    ignite: "",
    result: reading ? RANK_COPY[reading.archetype.rank][language] + " · " + STYLE_COPY[reading.archetype.style][language] : "",
  }[step];

  // Ignition frame.
  const shown = Math.min(stars, Math.floor(clock / STAR_MS) + 1);
  const current = fullRoute?.stations[shown - 1];
  const typed = current ? Array.from(current.note).slice(0, Math.floor((clock % STAR_MS) / TYPE_MS)).join("") : "";
  const forming = clock >= stars * STAR_MS;

  return (
    <dialog
      ref={dialog}
      className={"aiti-sheet step-" + step + (step === "signal" && copyState === "copied" ? " copied" : "")}
      aria-labelledby="aiti-heading"
      onCancel={(event) => {
        event.preventDefault();
        if (step === "ignite") finishIgnite();
        else onClose();
      }}
      onClick={(event) => { if (event.target === event.currentTarget && step !== "ignite") onClose(); }}
    >
      <section className="aiti-paper">
        {step !== "ignite" && step !== "quick" && (
          <ol className="aiti-progress" aria-hidden="true">
            {(["write", "signal", "receive", "result"] as const).map((name, index, all) => (
              <li key={name} className={all.indexOf(step as typeof name) >= index ? "done" : ""} />
            ))}
          </ol>
        )}
        <header className="aiti-heading">
          <div>
            <small className="aiti-eyebrow">{eyebrow}</small>
            <h2 id="aiti-heading" ref={heading} tabIndex={-1}>{title || text.igniteEyebrow}</h2>
          </div>
          <div className="aiti-tools">
            <button
              type="button"
              className={soundOn ? "aiti-sound on" : "aiti-sound"}
              aria-pressed={soundOn}
              aria-label={soundOn ? text.soundOff : text.soundOn}
              title={soundOn ? text.soundOff : text.soundOn}
              onClick={toggleSound}
            >
              <span className="sound-bars" aria-hidden="true"><i /><i /><i /></span>
            </button>
            {step === "ignite"
              ? <button type="button" className="aiti-skip" onClick={() => finishIgnite()}>{text.skip}</button>
              : <button type="button" className="aiti-close" onClick={onClose} aria-label={text.close}>×</button>}
          </div>
        </header>

        {step === "quick" && (
          <form onSubmit={(event) => { event.preventDefault(); if (picked.length >= ROUTE_MIN_STATIONS) lightPicked(); }}>
            <div className="aiti-body">
              <p className="aiti-help">{text.quickHelp}</p>
              <ul className="aiti-quick">
                {QUICK_ITEMS.map((item) => {
                  const on = picked.includes(item.key);
                  return (
                    <li key={item.key}>
                      <label className={on ? "on" : ""}>
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => setPicked(on ? picked.filter((key) => key !== item.key) : [...picked, item.key])}
                        />
                        <i style={{ background: CONCEPT_BY_KEY.get(item.key)?.layer.color }} aria-hidden="true" />
                        <span>{item[language]}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
            <footer className="aiti-footer">
              <small>{text.quickNote}</small>
              <div className="aiti-actions">
                <button className="aiti-primary" type="submit" disabled={picked.length < ROUTE_MIN_STATIONS}>
                  {picked.length < ROUTE_MIN_STATIONS ? text.quickMore(ROUTE_MIN_STATIONS - picked.length) : text.quickLight(picked.length)}
                  <span aria-hidden="true"> →</span>
                </button>
                <button type="button" className="aiti-link" onClick={() => go("write")}>{text.quickToWrite}</button>
              </div>
            </footer>
          </form>
        )}

        {step === "write" && (
          <form onSubmit={(event) => { event.preventDefault(); if (story.trim()) go("signal"); }}>
            <div className="aiti-body">
              <p className="aiti-help" id="aiti-write-help">{text.writeHelp}</p>
              {!soundOn && (
                <button type="button" className="aiti-sound-invite" onClick={toggleSound}>
                  <span className="sound-bars" aria-hidden="true"><i /><i /><i /></span>
                  {text.soundInvite}
                </button>
              )}
              <textarea
                ref={textfield}
                aria-label={text.writeTitle}
                aria-describedby="aiti-write-help"
                maxLength={1200}
                rows={5}
                value={story}
                placeholder={text.placeholder}
                onChange={(event) => { setStory(event.target.value); setReplace(false); }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && story.trim()) {
                    event.preventDefault();
                    go("signal");
                  }
                }}
              />
              {replace ? (
                <div className="aiti-replace">
                  {text.replace} <button type="button" onClick={setExample}>{text.confirm}</button>{" "}
                  <button type="button" onClick={() => setReplace(false)}>{text.cancel}</button>
                </div>
              ) : (
                <button
                  type="button"
                  className="aiti-link"
                  onClick={() => (story.trim() && story !== text.sampleText ? setReplace(true) : setExample())}
                >
                  {text.sample}
                </button>
              )}
            </div>
            <footer className="aiti-footer">
              <small>{text.writeNote}</small>
              <div className="aiti-actions">
                <button className="aiti-primary" type="submit" disabled={!story.trim()}>
                  {text.encode}<span aria-hidden="true"> →</span>
                </button>
                <kbd className="aiti-kbd" aria-hidden="true">{text.submitHint}</kbd>
                <button type="button" className="aiti-link" onClick={() => go("receive")}>{text.haveReply}</button>
              </div>
            </footer>
          </form>
        )}

        {step === "signal" && (
          <>
            <div className="aiti-body">
              <div className="aiti-signal" aria-hidden="true">
                <i /><i /><i />
                <p>“{Array.from(story.trim()).slice(0, 60).join("")}{Array.from(story.trim()).length > 60 ? "…" : ""}”</p>
              </div>
              <p className="aiti-help">{text.signalHelp}</p>
              <p className="aiti-payload">{text.signalPayload(Array.from(story.trim()).length)}</p>
              {copyState === "manual" && (
                <label className="aiti-manual">
                  <span>{text.manual}</span>
                  <textarea readOnly value={prompt} rows={4} onFocus={(event) => event.currentTarget.select()} />
                </label>
              )}
            </div>
            <footer className="aiti-footer">
              <div className="aiti-actions">
                {copyState !== "idle" ? (
                  <button type="button" className="aiti-primary" onClick={() => go("receive")}>
                    {text.sent}<span aria-hidden="true"> →</span>
                  </button>
                ) : (
                  <button type="button" className="aiti-primary" onClick={copySignal}>{text.copySignal}</button>
                )}
                {copyState === "copied" && <small className="aiti-ok" role="status">{text.copied}</small>}
                <button type="button" className="aiti-link" onClick={() => go("write")}>{text.backToWrite}</button>
              </div>
            </footer>
          </>
        )}

        {step === "receive" && (
          <>
            <div className="aiti-body">
              <p className="aiti-help" id="aiti-receive-help">{text.receiveHelp}</p>
              <textarea
                className="aiti-echo"
                aria-label={text.receiveTitle}
                aria-describedby="aiti-receive-help"
                value={reply}
                rows={7}
                spellCheck={false}
                placeholder={text.receivePlaceholder}
                onChange={(event) => receive(event.target.value)}
              />
              <div className="aiti-status" aria-live="polite">
                {parsed && (parsed.ok
                  ? <p className="aiti-ok">{text.decoding(parsed.route.stations.length)}</p>
                  : <p className="aiti-error">
                    {parsed.error === "too-few" ? text.tooFew(parsed.found, ROUTE_MIN_STATIONS) : text.missing}
                  </p>)}
                {parsed && parsed.skipped.length > 0 && <small>{text.skipped(parsed.skipped.length)}</small>}
              </div>
            </div>
            <footer className="aiti-footer">
              <div className="aiti-actions">
                <button type="button" className="aiti-link" onClick={() => go(story.trim() ? "signal" : "write")}>
                  {story.trim() ? text.backToSignal : text.backToWrite}
                </button>
                <button type="button" className="aiti-secondary paste" onClick={pasteReply}>{text.paste}</button>
                <button type="button" className="aiti-link" onClick={() => receive(SAMPLE_REPLY[language])}>{text.sampleReply}</button>
              </div>
            </footer>
          </>
        )}

        {step === "ignite" && fullRoute && (
          <div className="aiti-ignite">
            <StarChart route={fullRoute} language={language} revealed={shown} className="aiti-chart" />
            <p className="aiti-counter">{text.lit(shown, TOTAL_STARS)}</p>
            <div className="aiti-quote" aria-live="polite">
              {forming ? (
                <b className="aiti-forming">{text.forming}</b>
              ) : current && (
                <>
                  <b style={{ color: CONCEPT_BY_KEY.get(current.key)?.layer.color }}>{nameOf(current.key)}</b>
                  {current.note && <q>{typed}<span className="aiti-caret" aria-hidden="true" /></q>}
                </>
              )}
            </div>
          </div>
        )}

        {step === "result" && route && reading && (
          <>
            <div className="aiti-body aiti-result">
              <div className="aiti-type">
                <Sigil rank={reading.archetype.rank} style={reading.archetype.style} className="aiti-result-sigil" />
                <small className={"archetype-rarity " + reading.archetype.rarity}>
                  {text.rarity(RARITY_COPY[reading.archetype.rarity][language])}
                </small>
                <p className="aiti-line">{LINE_COPY[reading.archetype.rank][reading.archetype.style][language]}</p>
                {reading.archetype.badges.map((badge) => (
                  <p key={badge} className="archetype-badge">
                    <b>{BADGE_COPY[badge][language]}</b>
                    {BADGE_LINE[badge][language]}
                  </p>
                ))}
              </div>
              <DepthTrack language={language} position={reading.position} />
              <div className="aiti-evidence">
                <StarChart route={route} language={language} className="aiti-chart small" />
                <div>
                  {reading.evidence && (
                    <p className="aiti-because">
                      <small>{text.because}</small>
                      <q>{reading.evidence.note}</q>
                      <span>→ {nameOf(reading.evidence.key)}</span>
                    </p>
                  )}
                  <p className="aiti-stats">{text.lit(reading.lit, TOTAL_STARS)}</p>
                </div>
              </div>

              {adjusting ? (
                <div className="aiti-adjust">
                  <p className="aiti-help">{text.adjustHelp}</p>
                  <ol>
                    {fullRoute!.stations.map((station) => {
                      const kept = !omitted.includes(station.key);
                      const last = kept && route.stations.length === 1;
                      return (
                        <li key={station.key} className={kept ? "" : "muted"}>
                          <label>
                            <input
                              type="checkbox"
                              checked={kept}
                              disabled={last}
                              onChange={() => setOmitted(kept
                                ? [...omitted, station.key]
                                : omitted.filter((key) => key !== station.key))}
                            />
                            <span>
                              <b>{nameOf(station.key)}</b>
                              {station.note && <q>{station.note}</q>}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ) : reading.nearby.length > 0 && (
                <div className="aiti-nearby">
                  <small>{text.nearbyTitle}</small>
                  <p className="aiti-help">{text.nearbyHelp}</p>
                  <div>
                    {reading.nearby.map((key) => (
                      <button key={key} type="button" onClick={() => onInspect(key)}>
                        <i style={{ background: CONCEPT_BY_KEY.get(key)?.layer.color }} />
                        {nameOf(key)}<span aria-hidden="true">↗</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <AitiGallery language={language} current={reading.archetype} />
            </div>
            <footer className="aiti-footer">
              <div className="aiti-actions">
                <button type="button" className="aiti-primary" onClick={() => onPlay(route)}>
                  {text.play}<span aria-hidden="true"> →</span>
                </button>
                <button type="button" className="aiti-secondary admire" onClick={() => { sharedScore().admire(); onAdmire(); }}>{text.admire}</button>
                <PosterButton route={route} reading={reading} language={language} className="aiti-secondary poster" />
                <ShareLinkButton route={route} language={language} className="aiti-secondary" />
              </div>
              <div className="aiti-actions minor">
                <button type="button" className="aiti-link" onClick={() => setAdjusting(!adjusting)}>
                  {adjusting ? text.adjustDone : text.adjust}
                </button>
                <button type="button" className="aiti-link" onClick={restart}>{text.retest}</button>
              </div>
            </footer>
          </>
        )}
      </section>
    </dialog>
  );
}
