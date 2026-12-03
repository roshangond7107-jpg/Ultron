import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCommandLanguage } from "../src/app/command-language.js";
import { hinglishCommandCases } from "./fixtures/hinglish-commands.mjs";

test("Hinglish command evaluation fixture contains exactly 100 cases", () => {
  assert.equal(hinglishCommandCases.length, 100);
});

test("all 100 English, Hindi and Hinglish commands normalize to expected intents", () => {
  for (const [index, sample] of hinglishCommandCases.entries()) {
    assert.equal(normalizeCommandLanguage(sample.input), sample.expected, `case ${index + 1}: ${sample.input}`);
  }
});

test("normalizer preserves unrecognized user text instead of guessing an intent", () => {
  for (const input of ["kal ka weather", "मुझे एक कहानी सुनाओ", "random phrase"]) {
    assert.equal(normalizeCommandLanguage(input), input);
  }
});
