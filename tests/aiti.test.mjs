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
