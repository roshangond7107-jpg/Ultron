import test from "node:test";
import assert from "node:assert/strict";
import { voiceFallbackMessage } from "../src/app/voice-fallback.js";

test("voice fallback messages are actionable for known browser errors", () => {
  for (const reason of ["unsupported", "not-allowed", "service-not-allowed", "audio-capture", "network", "no-speech", "aborted", "mic-timeout"]) {
    const message = voiceFallbackMessage(reason);
    assert.ok(message.length > 20, `missing fallback for ${reason}`);
    assert.match(message, /type|allow|microphone|connection|try again/i);
  }
});

test("unknown and non-string reasons use a safe generic message", () => {
  assert.match(voiceFallbackMessage("weird-error"), /try again or type/i);
  assert.match(voiceFallbackMessage(null), /type your command/i);
});
