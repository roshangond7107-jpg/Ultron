import test from "node:test";
import assert from "node:assert/strict";
import { detectLanguage } from "../src/core/language-detection.js";

test("detects Hindi written in Devanagari", () => {
  assert.equal(detectLanguage("नमस्ते, आप कैसे हैं?"), "hi");
});

test("Devanagari takes precedence in mixed-script text", () => {
  assert.equal(detectLanguage("Please summarize यह पाठ"), "hi");
});

test("detects common Roman-Hindi markers as Hinglish", () => {
  assert.equal(detectLanguage("Yeh report summarize karo please"), "hinglish");
  assert.equal(detectLanguage("mujhe homework mein help chahiye"), "hinglish");
});

test("detects markers without regard to case", () => {
  assert.equal(detectLanguage("KYA tum aaoge?"), "hinglish");
});

test("English and text without language markers use the English fallback", () => {
  assert.equal(detectLanguage("Please summarize this report."), "en");
  assert.equal(detectLanguage("The chair is comfortable."), "en");
  assert.equal(detectLanguage(""), "en");
  assert.equal(detectLanguage("   "), "en");
});

test("non-string input is handled without throwing", () => {
  assert.equal(detectLanguage(null), "en");
  assert.equal(detectLanguage(undefined), "en");
  assert.equal(detectLanguage(42), "en");
});

test("exports a function with the expected name", () => {
  assert.equal(typeof detectLanguage, "function");
});
