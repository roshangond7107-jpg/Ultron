import test from "node:test";
import assert from "node:assert/strict";
import { voiceFallbackMessage } from "../src/app/voice-fallback.js";

test("voice fallback gives actionable guidance for unsupported browsers", () => {
  assert.match(voiceFallbackMessage("unsupported"), /type your command/i);
});

test("microphone permission denial explains how to recover and keeps typing available", () => {
  const message = voiceFallbackMessage("not-allowed");
  assert.match(message, /microphone access is blocked/i);
  assert.match(message, /site permissions|allow microphone/i);
  assert.match(message, /typing still works/i);
});

test("device, network and speech-recognition errors have distinct fallbacks", () => {
  assert.match(voiceFallbackMessage("audio-capture"), /No microphone/i);
  assert.match(voiceFallbackMessage("network"), /connection/i);
  assert.match(voiceFallbackMessage("no-speech"), /No speech/i);
  assert.match(voiceFallbackMessage("aborted"), /stopped/i);
});

test("unknown voice errors remain recoverable", () => {
  assert.match(voiceFallbackMessage("unknown-error"), /try again or type/i);
});
