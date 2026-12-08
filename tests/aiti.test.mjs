import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const outDir = await mkdtemp(join(tmpdir(), "acs-aiti-"));
after(() => rm(outDir, { recursive: true, force: true }));
const bundle = async (name, ext = ".ts") => {
  await build({
    entryPoints: [fileURLToPath(new URL("../app/" + name + ext, import.meta.url))],
    bundle: true, format: "esm", platform: "neutral", logLevel: "silent",
    outfile: join(outDir, name + ".mjs"),
    loader: { ".json": "json" },
  });
  return import(pathToFileURL(join(outDir, name + ".mjs")).href);
};
const { readRoute, darkNeighbours, TOTAL_STARS } = await bundle("aiti");
const { parseRoute, buildRoutePrompt } = await bundle("personal-route");
const { SAMPLE_REPLY } = await bundle("aiti-copy");

test("both sample echoes parse into a five-star route", () => {
  for (const lang of ["zh", "en"]) {
    const parsed = parseRoute(SAMPLE_REPLY[lang]);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.route.stations.length, 5);
    assert.equal(parsed.skipped.length, 0);
  }
});

test("a reading quotes the visitor and offers unlit neighbours only", () => {
  const route = parseRoute(SAMPLE_REPLY.zh).route;
  const reading = readRoute(route);
  assert.equal(TOTAL_STARS, 201);
  assert.equal(reading.lit, 5);
  assert.ok(reading.evidence?.note);
  assert.ok(reading.nearby.length > 0 && reading.nearby.length <= 3);
  const lit = new Set(route.stations.map((station) => station.key));
  reading.nearby.forEach((key) => assert.equal(lit.has(key), false));
});

test("the position follows the rank rule and counts walked layers", () => {
  const route = { title: "t", stations: [
    { key: "1:CHATBOT", note: "a" }, { key: "1:PROMPT", note: "b" },
    { key: "2:RAG", note: "c" }, { key: "5:CONTROL", note: "d" }, { key: "8:UNDERSTANDING", note: "e" },
  ] };
  const { position } = readRoute(route);
  assert.equal(position.reached, 5);
  assert.equal(position.deepest, 8);
  assert.deepEqual(position.walked, [1, 2, 5, 8]);
  assert.equal(position.toBoundary, 3);
  const surface = readRoute({ title: "", stations: route.stations.slice(0, 2) }).position;
  assert.deepEqual([surface.reached, surface.deepest, surface.toBoundary], [1, 1, 7]);
});

test("removing a star recalculates the reading", () => {
  const route = { title: "t", stations: [
    { key: "1:CHATBOT", note: "a" }, { key: "2:RAG", note: "b" }, { key: "4:EVALUATION", note: "c" },
  ] };
  const deep = readRoute(route);
  const shallow = readRoute({ ...route, stations: route.stations.slice(0, 1) });
  assert.notEqual(deep.toLayer, shallow.toLayer);
  assert.deepEqual(darkNeighbours({ title: "", stations: [] }), []);
});

test("the prompt carries the visitor's story in place of the placeholder", () => {
  const story = "我用 AI 把一段采访整理成文章​。";
  const prompt = buildRoutePrompt("zh", story);
  assert.match(prompt, /我的经历：\n我用 AI 把一段采访整理成文章 。$/);
  assert.doesNotMatch(prompt, /在这里写你的经历/);
  assert.match(buildRoutePrompt("en"), /Write your experience here/);
  assert.match(prompt, /摘录我原文/);
});

const { sigilMarkup } = await bundle("aiti-sigil");
const { posterUrl } = await bundle("aiti-poster");

test("all sixteen AITI sigils are distinct and contain no visitor text", () => {
  const ranks = ["daybreak", "starstream", "deepfield", "horizon"];
  const styles = ["seeker", "surveyor", "weaver", "watcher"];
  const marks = new Set();
  for (const rank of ranks) for (const style of styles) {
    const mark = sigilMarkup(rank, style);
    assert.doesNotMatch(mark, /NaN|undefined|<script|<text/);
    marks.add(mark);
  }
  assert.equal(marks.size, 16);
});

test("the poster points at the public page only, never a local or route URL", () => {
  assert.equal(posterUrl("https://example.org/sphere/index.html?lang=zh#route=abc"), "example.org/sphere");
  assert.equal(posterUrl("https://example.org/"), "example.org");
  assert.equal(posterUrl("http://localhost:5191/index.html"), "");
  assert.equal(posterUrl("http://127.0.0.1:3000/"), "");
  assert.equal(posterUrl("file:///Users/someone/AI.html"), "");
});
