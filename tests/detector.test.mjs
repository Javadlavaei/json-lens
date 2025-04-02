import test from "node:test";
import assert from "node:assert/strict";
import { annotateValue, computeStats, formatJsonPath, tryParseJson } from "../src/detector.js";

test("parses valid object/array JSON and rejects prose", () => {
  assert.equal(tryParseJson('{"ok": true}').ok, true);
  assert.equal(tryParseJson("[1, 2, 3]").ok, true);
  assert.equal(tryParseJson("hello world").ok, false);
  assert.equal(tryParseJson("42").ok, false);
});

test("formats safe JSONPath expressions", () => {
  assert.equal(formatJsonPath(["users", 0, "email"]), "$.users[0].email");
  assert.equal(formatJsonPath(["meta", "x-request-id"]), "$.meta['x-request-id']");
});

test("annotates colors, urls, iso dates and unix epochs", () => {
  assert.equal(annotateValue("#38bdf8").kind, "color");
  assert.equal(annotateValue("https://example.com").kind, "url");
  assert.equal(annotateValue("2025-03-19T12:30:00Z").kind, "date");
  assert.equal(annotateValue(1742387400).kind, "epoch");
  assert.equal(annotateValue("plain"), null);
});

test("computes structural stats", () => {
  const stats = computeStats({ a: 1, b: [1, { c: 2 }] });
  assert.equal(stats.keys, 3);
  assert.equal(stats.arrays, 1);
  assert.ok(stats.maxDepth >= 3);
});
