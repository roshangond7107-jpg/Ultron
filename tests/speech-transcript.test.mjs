import test from "node:test";
import assert from "node:assert/strict";
import { splitSpeechResults } from "../src/app/speech-transcript.js";

test("speech transcript separates interim text from final command text", () => {
  const results = [
    { isFinal: false, 0: { transcript: "open the " } },
    { isFinal: true, 0: { transcript: "biology notes" } }
  ];
  assert.deepEqual(splitSpeechResults(results), { interimText: "open the", finalText: "biology notes" });
});

test("speech transcript honors resultIndex and ignores empty results", () => {
  const results = [
    { isFinal: true, 0: { transcript: "old text" } },
    { isFinal: false, 0: { transcript: "new text" } }
  ];
  assert.deepEqual(splitSpeechResults(results, 1), { interimText: "new text", finalText: "" });
  assert.deepEqual(splitSpeechResults(null), { interimText: "", finalText: "" });
  assert.deepEqual(splitSpeechResults([], 0), { interimText: "", finalText: "" });
});

test("speech transcript joins multiple results with normal spacing", () => {
  const results = [
    { isFinal: true, 0: { transcript: " add task " } },
    { isFinal: true, 0: { transcript: " biology " } }
  ];
  assert.deepEqual(splitSpeechResults(results), { interimText: "", finalText: "add task biology" });
});
