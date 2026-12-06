import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const outDir = await mkdtemp(join(tmpdir(), "acs-archetype-"));
after(() => rm(outDir, { recursive: true, force: true }));
const bundle = async (name) => {
  await build({
    entryPoints: [fileURLToPath(new URL("../app/" + name + ".ts", import.meta.url))],
    bundle: true,
    format: "esm",
    platform: "neutral",
    outfile: join(outDir, name + ".mjs"),
    logLevel: "silent",
  });
  return import(pathToFileURL(join(outDir, name + ".mjs")).href);
};
const { routeArchetype, THEME_OVERRIDE_KEYS } = await bundle("route-archetype");
const copy = await bundle("archetype-copy");
const { CONCEPTS, LAYERS } = await bundle("cognition-model");

const pick = (layer, offset = 0) => CONCEPTS.filter((concept) => concept.layer.id === layer)[offset].key;
const make = (keys, note = "") => ({ title: "t", stations: keys.map((key) => ({ key, note })) });

const keys = (list) => make(list.map((name) => name));

test("trying many generators near the surface is a Daybreak Surveyor", () => {
  const result = routeArchetype(keys(["1:CHATBOT", "1:TEXT GENERATION", "1:IMAGE GENERATION", "1:TEXT-TO-VIDEO", "1:AI SEARCH"]));
  assert.equal(result.rank, "daybreak");
  assert.equal(result.style, "surveyor");
  assert.deepEqual(result.badges, []);
});

test("the sample story (an article, then a searchable page) is a builder, not a watcher", () => {
  const result = routeArchetype(keys(["1:AI", "1:PROMPT", "1:TEXT GENERATION", "1:AIGC", "1:AI CODING"]));
  assert.equal(result.rank, "daybreak");
  assert.equal(result.style, "weaver");
});

test("wiring up retrieval and agents is a Weaver; layer 2 is still Daybreak", () => {
  const result = routeArchetype(keys(["1:CHATBOT", "2:API", "2:RAG", "2:VECTOR DATABASE", "2:AGENT", "2:MCP"]));
  assert.equal(result.rank, "daybreak");
  assert.equal(result.style, "weaver");
});

test("asking how the model works is a Seeker", () => {
  const result = routeArchetype(keys(["1:CHATBOT", "1:TOKEN", "3:TRANSFORMER", "3:ATTENTION", "3:PRETRAINING"]));
  assert.equal(result.style, "seeker");
  assert.equal(result.rank, "starstream");
});

test("checking prompts and catching failures is a Watcher", () => {
  const result = routeArchetype(keys(["1:PROMPT", "1:SYSTEM PROMPT", "4:GUARDRAILS", "6:HALLUCINATION", "6:FACTUALITY"]));
  assert.equal(result.style, "watcher");
  assert.equal(result.rank, "deepfield");
});

test("a tie goes to the style met latest, and generic chat alone is a Watcher", () => {
  assert.equal(routeArchetype(keys(["1:AI", "1:TEXT GENERATION", "1:AI CODING"])).style, "weaver");
  assert.equal(routeArchetype(keys(["1:AI", "1:AI CODING", "1:TEXT GENERATION"])).style, "surveyor");
  assert.equal(routeArchetype(keys(["1:AI", "1:CHATBOT", "1:AIGC", "1:LLM"])).style, "watcher");
});

test("notes never change the type", () => {
  const route = ["1:CHATBOT", "2:RAG", "4:EVALUATION", "6:HALLUCINATION"];
  assert.deepEqual(routeArchetype(keys(route)), routeArchetype(make(route, "想了很久")));
});

test("every theme override names a real concept", () => {
  const known = new Set(CONCEPTS.map((concept) => concept.key));
  THEME_OVERRIDE_KEYS.forEach((key) => assert.ok(known.has(key), key));
});

test("one stray deep station does not lift the rank", () => {
  const result = routeArchetype(make([pick(1), pick(1, 1), pick(2), pick(2, 1), pick(1, 2), pick(2, 2), pick(8)]));
  assert.equal(result.rank, "daybreak");
});

test("touching all eight layers from 1 to 8 earns both badges", () => {
  const result = routeArchetype(make([1, 2, 3, 4, 5, 6, 7, 8].map((layer) => pick(layer))));
  assert.deepEqual(result.badges.sort(), ["all-sky", "traverser"]);
});

test("a route whose keys are all unknown has no archetype", () => {
  assert.equal(routeArchetype(make(["9:NOPE", "9:ALSO"])), null);
});

test("every rank and style pair has a name, a rarity and a one-liner in both languages", () => {
  const ranks = ["daybreak", "starstream", "deepfield", "horizon"];
  const styles = ["seeker", "surveyor", "weaver", "watcher"];
  assert.equal(ranks.length, LAYERS.length / 2);
  for (const lang of ["zh", "en"]) {
    for (const rank of ranks) {
      assert.ok(copy.RANK_COPY[rank][lang]);
      for (const style of styles) {
        assert.ok(copy.STYLE_COPY[style][lang]);
        assert.ok(copy.LINE_COPY[rank][style][lang].length > 8);
      }
    }
    for (const rarity of ["common", "uncommon", "rare"]) assert.ok(copy.RARITY_COPY[rarity][lang]);
    for (const badge of ["all-sky", "traverser"]) {
      assert.ok(copy.BADGE_COPY[badge][lang]);
      assert.ok(copy.BADGE_LINE[badge][lang]);
    }
  }
});

test("the surveyor one-liner keeps the pelican test", () => {
  assert.match(copy.LINE_COPY.starstream.surveyor.zh, /鹈鹕测试/);
  assert.match(copy.LINE_COPY.starstream.surveyor.en, /pelican test/);
});
