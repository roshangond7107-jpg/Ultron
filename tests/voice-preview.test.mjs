import test from "node:test";
import assert from "node:assert/strict";
import { normalizeVoiceTranscript } from "../src/app/voice-preview.js";

test("voice transcript preview trims whitespace and rejects non-text values", () => {
  assert.equal(normalizeVoiceTranscript("  open biology notes  "), "open biology notes");
  assert.equal(normalizeVoiceTranscript(null), "");
  assert.equal(normalizeVoiceTranscript("   "), "");
});

test("voice transcript preview bounds unusually long recognition output", () => {
  assert.equal(normalizeVoiceTranscript("x".repeat(5000)).length, 4000);
});
