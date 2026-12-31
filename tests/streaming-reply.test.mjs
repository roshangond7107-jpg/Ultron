import test from "node:test";
import assert from "node:assert/strict";
import { splitIntoWordTokens, streamTextIntoElement } from "../src/ui/streaming-reply.js";

test("splitIntoWordTokens preserves exact text and spacing when joined", () => {
  const sample = "Hello ULTRON,   this is a   multi-word reply.\nSecond line here.";
  assert.equal(splitIntoWordTokens(sample).join(""), sample);
  assert.deepEqual(splitIntoWordTokens(""), []);
});

test("streamTextIntoElement renders short replies and reduced-motion replies immediately", async () => {
  const target = { textContent: "" };
  let completed = false;
  const ctrl1 = streamTextIntoElement(target, "Short reply.", {
    minLengthToStream: 120,
    onComplete: () => { completed = true; }
  });
  await ctrl1.done;
  assert.equal(target.textContent, "Short reply.");
  assert.equal(completed, true);

  const longText = "word ".repeat(40).trim();
  const reducedWindow = { matchMedia: () => ({ matches: true }) };
  const target2 = { textContent: "" };
  const ctrl2 = streamTextIntoElement(target2, longText, {
    minLengthToStream: 20,
    windowRef: reducedWindow
  });
  await ctrl2.done;
  assert.equal(target2.textContent, longText);
});

test("streamTextIntoElement progressively streams long replies and settles immediately on cancel", async () => {
  const target = { textContent: "" };
  const snapshots = [];
  const longText = "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu";
  const ctrl = streamTextIntoElement(target, longText, {
    wordsPerTick: 2,
    intervalMs: 4,
    minLengthToStream: 10,
    windowRef: { matchMedia: () => ({ matches: false }) },
    onProgress: partial => snapshots.push(partial)
  });
  await ctrl.done;
  assert.ok(snapshots.length > 2, "expected multiple progressive updates");
  assert.equal(target.textContent, longText);

  const target2 = { textContent: "" };
  const ctrl2 = streamTextIntoElement(target2, longText, {
    wordsPerTick: 1,
    intervalMs: 50,
    minLengthToStream: 10,
    windowRef: { matchMedia: () => ({ matches: false }) }
  });
  ctrl2.cancel();
  await ctrl2.done;
  assert.equal(target2.textContent, longText, "cancel must flush full text immediately");
});
