import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

// CI runs a Node without TypeScript stripping, so bundle the module first.
const outDir = await mkdtemp(join(tmpdir(), "acs-route-"));
after(() => rm(outDir, { recursive: true, force: true }));
await build({
  entryPoints: [fileURLToPath(new URL("../app/personal-route.ts", import.meta.url))],
  bundle: true,
  format: "esm",
  platform: "neutral",
  outfile: join(outDir, "personal-route.mjs"),
  logLevel: "silent",
});
const route = await import(pathToFileURL(join(outDir, "personal-route.mjs")).href);
const { parseRoute, encodeRoute, decodeRoute, routeLink, buildRoutePrompt } = route;

const sample = [
  "ACS-PATH 1",
  "title: 从写周报到搭智能体",
  "1:CHATBOT | 第一次用它写周报",
  "1:PROMPT | 发现问法决定答案",
  "2:RAG | 让它读公司文档，结果它开始编页码",
  "6:HALLUCINATION | 才知道它会一本正经地胡说",
].join("\n");

test("the handoff example parses into four stations", () => {
  const result = parseRoute(sample);
  assert.equal(result.ok, true);
  assert.equal(result.route.title, "从写周报到搭智能体");
  assert.deepEqual(result.route.stations.map((station) => station.key), [
    "1:CHATBOT", "1:PROMPT", "2:RAG", "6:HALLUCINATION",
  ]);
  assert.equal(result.route.stations[2].note, "让它读公司文档，结果它开始编页码");
  assert.deepEqual(result.skipped, []);
});

test("chat wrapping, fences and quotes around the block are ignored", () => {
  const pasted = [
    "好的，这是你的路线：",
    "",
    "```text",
    sample,
    "```",
    "",
    "希望对你有帮助！",
    "1:AGENT | this line is after the fence and must not count",
  ].join("\n");
  const result = parseRoute(pasted);
  assert.equal(result.ok, true);
  assert.equal(result.route.stations.length, 4);
  assert.deepEqual(result.skipped, []);
});

test("names, aliases and missing layer numbers still resolve", () => {
  const result = parseRoute([
    "ACS-PATH 1",
    "title: names",
    "对话机器人 | Chinese display name",
    "chat bot | English alias",
    "Prompt | English name, no layer",
    "4:EVALUATION",
    "8:OBSERVABILITY | layer picks the boundary concept",
  ].join("\n"));
  assert.equal(result.ok, true);
  // The first two lines are the same concept, so they merge.
  assert.deepEqual(result.route.stations.map((station) => station.key), [
    "1:CHATBOT", "1:PROMPT", "4:EVALUATION", "8:OBSERVABILITY",
  ]);
  assert.deepEqual(result.skipped.map((line) => line.reason), ["duplicate"]);
});

test("bad lines are skipped with a reason and a line number", () => {
  const result = parseRoute([
    "ACS-PATH 1",
    "1:CHATBOT | a",
    "1:NOT A REAL CONCEPT | b",
    "1:PROMPT | c",
    "1:PROMPT | repeated",
    "2:RAG | d",
  ].join("\n"));
  assert.equal(result.ok, true);
  assert.deepEqual(result.skipped.map(({ line, reason }) => [line, reason]), [
    [3, "unknown"],
    [5, "duplicate"],
  ]);
});

test("a route needs a header and at least three stations", () => {
  assert.deepEqual(parseRoute("1:CHATBOT\n1:PROMPT\n2:RAG").error, "missing-header");
  const short = parseRoute("ACS-PATH 1\n1:CHATBOT\n1:PROMPT");
  assert.equal(short.ok, false);
  assert.equal(short.error, "too-few");
  assert.equal(short.found, 2);
});

test("titles, notes and station counts are capped", () => {
  const lines = ["ACS-PATH 1", "title: " + "长".repeat(80)];
  const keys = ["1:CHATBOT", "1:PROMPT", "2:RAG", "2:AGENT", "4:EVALUATION"];
  for (let index = 0; index < 24; index += 1) {
    lines.push(keys[index % keys.length] + " | " + "字".repeat(index === 0 ? 100 : 4));
  }
  const result = parseRoute(lines.join("\n"));
  assert.equal(result.ok, true);
  assert.equal(result.truncated, true);
  assert.equal(Array.from(result.route.title).length, 40);
  assert.equal(Array.from(result.route.stations[0].note).length, 60);
  assert.equal(result.route.stations.length, 20);
  assert.equal(result.skipped.filter((line) => line.reason === "limit").length, 4);
});

test("markup and invisible characters arrive as inert plain text", () => {
  const result = parseRoute([
    "ACS-PATH 1",
    "title: <img src=x onerror=alert(1)>",
    "1:CHATBOT | <script>alert(1)</script>",
    "1:PRO\u200bMPT | hidden\u202e mark",
    "2:RAG",
  ].join("\n"));
  assert.equal(result.ok, true);
  // Markup is kept as text for React to escape; nothing here is ever HTML.
  assert.equal(result.route.title, "<img src=x onerror=alert(1)>");
  assert.doesNotMatch(JSON.stringify(result.route), /[\u200b\u202e]/);
});

test("links round-trip through the hash and reject tampering", async () => {
  const parsed = parseRoute(sample).route;
  const payload = await encodeRoute(parsed);
  assert.match(payload, /^1[A-Za-z0-9_-]+$/);
  const decoded = await decodeRoute(payload);
  assert.equal(decoded.ok, true);
  assert.deepEqual(decoded.route, parsed);

  const link = await routeLink(parsed, "https://example.test/?lang=zh#old");
  assert.equal(link.ok, true);
  assert.match(link.url, /^https:\/\/example\.test\/\?lang=zh#route=1/);
  assert.ok(link.url.length < 1800);

  assert.equal((await decodeRoute("1" + "A".repeat(40))).ok, false);
  assert.equal((await decodeRoute("2abc")).ok, false);
  assert.equal((await decodeRoute("1<script>")).ok, false);
  assert.equal((await decodeRoute("1" + "A".repeat(5000))).ok, false);
});

test("offline shares keep the route and language without exposing a local filename", async () => {
  const { homepage } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  const parsed = parseRoute(sample).route;
  const link = await routeLink(parsed, "file:///Users/example/Downloads/sphere.html?lang=zh&private=notes#old");
  assert.equal(link.ok, true);
  const url = new URL(link.url);
  assert.equal(url.origin, new URL(homepage).origin);
  assert.equal(url.pathname, "/");
  assert.equal(url.search, "?lang=zh");
  assert.deepEqual((await decodeRoute(url.hash.slice("#route=".length))).route, parsed);
});

test("the prompt lists every concept so it cannot drift from the data", () => {
  for (const lang of ["zh", "en"]) {
    const prompt = buildRoutePrompt(lang);
    assert.match(prompt, /ACS-PATH 1/);
    assert.equal((prompt.match(/^\d:[^\n]+ — /gm) ?? []).length, 201);
    assert.match(prompt, /^2:RAG — /m);
    assert.match(prompt, /^8:UNDERSTANDING — /m);
  }
});
