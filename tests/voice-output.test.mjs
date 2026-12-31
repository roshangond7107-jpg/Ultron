import test from "node:test";
import assert from "node:assert/strict";
import { detectSpeechLanguage, pickSpeechVoice, sanitizeSpeechText, splitSpeechText } from "../src/app/voice-output.js";

test("detectSpeechLanguage follows explicit choice, else Devanagari", () => {
  assert.equal(detectSpeechLanguage("नमस्ते, कैसे हैं?", "auto"), "hi-IN");
  assert.equal(detectSpeechLanguage("Hello there", "auto"), "en-IN");
  assert.equal(detectSpeechLanguage("नमस्ते", "en-IN"), "en-IN");
  assert.equal(detectSpeechLanguage("Hello", "hi-IN"), "hi-IN");
});

test("splitSpeechText keeps short replies intact", () => {
  assert.deepEqual(splitSpeechText("Task added."), ["Task added."]);
  assert.deepEqual(splitSpeechText("  "), []);
  assert.deepEqual(splitSpeechText(null), []);
});

test("splitSpeechText splits long text without dropping words", () => {
  const sentence = "This is a reasonably long sentence that should be split into smaller pieces for speech synthesis without losing any words.";
  const chunks = splitSpeechText(sentence, 60);
  assert.ok(chunks.length > 1);
  assert.equal(chunks.join(" ").replace(/\s+/g, " ").trim(), sentence);
  for (const chunk of chunks) assert.ok(chunk.length <= 60, `chunk too long: ${chunk.length}`);
});

test("splitSpeechText understands Hindi sentence endings", () => {
  const chunks = splitSpeechText("पहला वाक्य। दूसरा वाक्य। तीसरा वाक्य।", 20);
  assert.ok(chunks.length >= 3);
  assert.ok(chunks.every(chunk => chunk.length <= 20));
});

test("pickSpeechVoice prefers an exact match then the same base language", () => {
  const voices = [
    { voiceURI: "en-1", lang: "en-IN", name: "English India" },
    { voiceURI: "hi-1", lang: "hi-IN", name: "Hindi India" },
    { voiceURI: "en-2", lang: "en-US", name: "English US" }
  ];
  assert.equal(pickSpeechVoice(voices, { text: "नमस्ते" }).voiceURI, "hi-1");
  assert.equal(pickSpeechVoice(voices, { text: "Hello" }).voiceURI, "en-1");
  assert.equal(pickSpeechVoice(voices, { voiceURI: "en-2", text: "Hello" }).voiceURI, "en-2");
  assert.equal(pickSpeechVoice([], { text: "Hello" }), null);
});

test("pickSpeechVoice falls back to any installed voice", () => {
  const voices = [{ voiceURI: "fr-1", lang: "fr-FR", name: "French" }];
  assert.equal(pickSpeechVoice(voices, { text: "Hello" }).voiceURI, "fr-1");
  assert.equal(pickSpeechVoice([null, {}], { text: "Hello" }), null);
});

test("sanitizeSpeechText strips markdown syntax, links, and raw URLs for natural speech", () => {
  const raw = "## **Summary**\n- Open [Notes](https://example.com) and run `study overview` → ready · https://foo.bar";
  const cleaned = sanitizeSpeechText(raw);
  assert.equal(cleaned.includes("**"), false);
  assert.equal(cleaned.includes("`"), false);
  assert.equal(cleaned.includes("https://"), false);
  assert.equal(cleaned.includes("Notes"), true);
  assert.equal(cleaned.includes("to ready"), true);
  const chunks = splitSpeechText("**Hello**, see `study overview`!");
  assert.deepEqual(chunks, ["Hello, see study overview!"]);
});

test("pickSpeechVoice ranks neural and natural voices above legacy voices in the same locale", () => {
  const voices = [
    { voiceURI: "legacy", lang: "en-IN", name: "Microsoft David Desktop" },
    { voiceURI: "google", lang: "en-IN", name: "Google English (India)" },
    { voiceURI: "natural", lang: "en-IN", name: "Microsoft Neerja Online (Natural)" }
  ];
  assert.equal(pickSpeechVoice(voices, { text: "Good morning" }).voiceURI, "natural");
});
