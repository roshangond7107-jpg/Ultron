import test from "node:test";
import assert from "node:assert/strict";
import { normalizeVoiceTranscript } from "../src/app/voice-preview.js";

test("voice transcripts are trimmed and bounded", () => {
  assert.equal(normalizeVoiceTranscript("  add task biology  "), "add task biology");
  assert.equal(normalizeVoiceTranscript("x".repeat(5000)).length, 4000);
  assert.equal(normalizeVoiceTranscript(null), "");
  assert.equal(normalizeVoiceTranscript(42), "");
});
