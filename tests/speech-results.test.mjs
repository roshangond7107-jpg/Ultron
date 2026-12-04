import test from "node:test";
import assert from "node:assert/strict";
import { finalSpeechTranscript } from "../src/app/speech-results.js";

test("does not dispatch interim speech as a complete command", () => {
  assert.equal(finalSpeechTranscript([{ isFinal: false, 0: { transcript: "calculate 12 times" } }]), "");
});

test("waits for the final numeric word before returning a command", () => {
  const results = [
    { isFinal: true, 0: { transcript: "calculate 12 times" } },
    { isFinal: true, 0: { transcript: "8" } }
  ];
  assert.equal(finalSpeechTranscript(results), "calculate 12 times 8");
});

test("does not return a partial command when any segment is interim", () => {
  const results = [
    { isFinal: true, 0: { transcript: "ask ChatGPT" } },
    { isFinal: false, 0: { transcript: "explain gravity" } }
  ];
  assert.equal(finalSpeechTranscript(results), "");
});

test("normalizes spacing across finalized segments", () => {
  const results = [
    { isFinal: true, 0: { transcript: "  calculate 12 " } },
    { isFinal: true, 0: { transcript: " times   8 " } }
  ];
  assert.equal(finalSpeechTranscript(results), "calculate 12 times 8");
});
