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
const { routeArchetype } = await bundle("route-archetype");
const copy = await bundle("archetype-copy");
const { CONCEPTS, LAYERS } = await bundle("cognition-model");

const pick = (layer, offset = 0) => CONCEPTS.filter((concept) => concept.layer.id === layer)[offset].key;
const make = (keys, note = "") => ({ title: "t", stations: keys.map((key) => ({ key, note })) });

test("a route that stays near the surface and spreads out is a Daybreak Surveyor", () => {
  const result = routeArchetype(make([pick(1), pick(1, 1), pick(1, 2), pick(2), pick(2, 1), pick(2, 2), pick(2, 3)]));
  assert.equal(result.rank, "daybreak");
  assert.equal(result.style, "surveyor");
  assert.equal(result.rarity, "common");
  assert.deepEqual(result.badges, []);
});

test("a route driving inward without turning back is a Seeker", () => {
  const result = routeArchetype(make([pick(1), pick(2), pick(3), pick(4), pick(5), pick(5, 1), pick(6)]));
  assert.equal(result.rank, "deepfield");
  assert.equal(result.style, "seeker");
});

test("a route that doubles back between layers is a Weaver", () => {
  const result = routeArchetype(make([pick(1), pick(4), pick(2), pick(4, 1), pick(3), pick(4, 2), pick(2, 1)]));
  assert.equal(result.style, "weaver");
  assert.equal(result.rank, "starstream");
});

test("a short route is a Watcher whether or not it has notes", () => {
  const result = routeArchetype(make([pick(1), pick(4), pick(7), pick(7, 1)]));
  assert.equal(result.style, "watcher");
  assert.equal(result.rank, "horizon");
  assert.equal(result.rarity, "rare");
  assert.equal(routeArchetype(make([pick(1), pick(4), pick(7), pick(7, 1)], "想了很久")).style, "watcher");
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
