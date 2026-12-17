import test from "node:test";
import assert from "node:assert/strict";
import { buildOnlineVisionDisclosure, buildScreenContextSummary } from "../src/study/screen-context.js";

test("buildScreenContextSummary produces structured local-only screen summary", () => {
  const summary = buildScreenContextSummary({
    window: { pid: 100, processName: "notepad", title: "Lecture Outline.txt" },
    visibleText: [{ text: "File" }, { text: "Edit" }],
    ocrText: "Photosynthesis light reactions"
  });
  assert.equal(summary.localOnly, true);
  assert.equal(summary.headline, "notepad: Lecture Outline.txt");
  assert.deepEqual(summary.uiLabels, ["File", "Edit"]);
  assert.equal(summary.ocrCharacters, 30);
  assert.equal(summary.hasTextContext, true);
});

test("buildOnlineVisionDisclosure discloses everything leaving the laptop and defaults to blocked", () => {
  assert.throws(() => buildOnlineVisionDisclosure({ model: "gpt-4o" }), /Provider ID and exact model/);

  const unconfirmed = buildOnlineVisionDisclosure({
    providerId: "openai",
    model: "gpt-4o-mini",
    imageBytes: 120 * 1024,
    width: 1280,
    height: 720,
    windowTitle: "Biology Notes",
    includeOcrText: true,
    ocrCharacters: 180
  });
  assert.equal(unconfirmed.allowed, false);
  assert.equal(unconfirmed.requiresExplicitConfirmation, true);
  assert.match(unconfirmed.summary, /120 KB \(1280x720\)/);
  assert.match(unconfirmed.summary, /180 characters of extracted OCR text/);
  assert.match(unconfirmed.summary, /openai \(gpt-4o-mini\)/);

  const confirmed = buildOnlineVisionDisclosure({
    providerId: "openai",
    model: "gpt-4o-mini",
    imageBytes: 1024,
    confirmed: true
  });
  assert.equal(confirmed.allowed, true);
});
