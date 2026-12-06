import type { Lang } from "./cognition-model";
import { buildRoutePrompt } from "./personal-route";

// Who turns a visitor's story into an ACS-PATH reply.
//
// Today it is "relay": the site builds a prompt, the visitor carries it to
// their own AI and pastes the reply back. Nothing leaves the browser except by
// the visitor's hand.
//
// A future "direct" interpreter can call a model from a backend and return the
// same ACS-PATH text. Everything after the reply (parsing, ignition, AITI,
// sharing) is shared, so switching only removes the copy and paste steps. Doing
// so changes the privacy promise shown in the flow; update that copy with it.
export type StoryInterpreter =
  | { kind: "relay"; prompt: (story: string, lang: Lang) => string }
  | { kind: "direct"; interpret: (story: string, lang: Lang) => Promise<string> };

export const relayInterpreter: StoryInterpreter = {
  kind: "relay",
  prompt: (story, lang) => buildRoutePrompt(lang, story),
};

export const STORY_INTERPRETER: StoryInterpreter = relayInterpreter;
