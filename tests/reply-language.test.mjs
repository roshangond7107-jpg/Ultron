import test from "node:test";
import assert from "node:assert/strict";
import {
  detectReplyLanguage,
  isReplyLanguage,
  languageCommandState,
  resolveRecognitionLanguage,
  resolveReplyLanguage
} from "../src/app/reply-language.js";
import { voiceReply } from "../src/app/voice-replies.js";

test("reply language detection reuses the shared detector", () => {
  assert.equal(detectReplyLanguage("मुझे मदद चाहिए"), "hi");
  assert.equal(detectReplyLanguage("mujhe help chahiye"), "hinglish");
  assert.equal(detectReplyLanguage("Please summarize this"), "en");
});

test("an explicit per-message override wins over the saved preference", () => {
  assert.equal(resolveReplyLanguage("hello", "hi", "en"), "hi");
  assert.equal(resolveReplyLanguage("नमस्ते", "auto", "en"), "en");
});

test("a saved preference wins when no per-message override is given", () => {
  assert.equal(resolveReplyLanguage("hello", "auto", "hinglish"), "hinglish");
  assert.equal(resolveReplyLanguage("नमस्ते", "auto", "hi"), "hi");
});

test("auto resolves by detecting the message language", () => {
  assert.equal(resolveReplyLanguage("मुझे मदद चाहिए", "auto", "auto"), "hi");
  assert.equal(resolveReplyLanguage("mujhe help chahiye", "auto", "auto"), "hinglish");
  assert.equal(resolveReplyLanguage("hello", "auto", "auto"), "en");
});

test("invalid values fall back safely", () => {
  assert.equal(isReplyLanguage("hi"), true);
  assert.equal(isReplyLanguage("fr"), false);
  assert.equal(resolveReplyLanguage("hello", "fr", "de"), "en");
  assert.equal(resolveReplyLanguage(null, null, null), "en");
});

test("spoken language commands move listening, reply and profile together", () => {
  assert.deepEqual(languageCommandState("language-hi"), {
    reply: "hi", profile: "hi-IN", listen: "hi-IN", adaptive: "", message: "hindi", voice: "hi"
  });
  assert.deepEqual(languageCommandState("language-en"), {
    reply: "en", profile: "en-IN", listen: "en-IN", adaptive: "", message: "english", voice: "en"
  });
  assert.deepEqual(languageCommandState("language-hinglish"), {
    reply: "hinglish", profile: "auto", listen: "en-IN", adaptive: "en-IN", message: "hinglish", voice: "hinglish"
  });
  assert.deepEqual(languageCommandState("language-auto"), {
    reply: "auto", profile: "auto", listen: null, adaptive: "", message: "auto", voice: "en"
  });
  assert.equal(languageCommandState("mute"), null);
});

test("every language command has a real spoken acknowledgement", () => {
  for (const action of ["language-hi", "language-en", "language-hinglish", "language-auto"]) {
    const state = languageCommandState(action);
    const reply = voiceReply(state.message, state.voice);
    assert.equal(typeof reply, "string", action);
    assert.ok(reply.length > 0, action + " acknowledgement must not be empty");
  }
  assert.equal(voiceReply("english", "en"), "English mode. I will listen and reply in English.");
});

test("recognition language prefers an explicit profile, then adaptive, then reply language", () => {
  assert.equal(resolveRecognitionLanguage("hi-IN", "en-IN", "en"), "hi-IN");
  assert.equal(resolveRecognitionLanguage("en-IN", "hi-IN", "hi"), "en-IN");
  assert.equal(resolveRecognitionLanguage("auto", "hi-IN", "en"), "hi-IN");
  assert.equal(resolveRecognitionLanguage("auto", "en-IN", "hi"), "en-IN");
  assert.equal(resolveRecognitionLanguage("auto", "", "hi"), "hi-IN");
  assert.equal(resolveRecognitionLanguage("auto", "", "hinglish"), "en-IN");
  assert.equal(resolveRecognitionLanguage("auto", "", "auto"), "en-IN");
  assert.equal(resolveRecognitionLanguage(undefined, undefined, undefined), "en-IN");
});

test("an English voice command overrides a previously pinned Hindi listener", () => {
  const state = languageCommandState("language-en");
  const nextProfileLanguage = state.profile;
  assert.equal(resolveRecognitionLanguage(nextProfileLanguage, state.adaptive, state.reply), "en-IN");
  const legacyProfileLanguage = "hi-IN";
  assert.equal(resolveRecognitionLanguage(legacyProfileLanguage, state.adaptive, state.reply), "hi-IN");
});
