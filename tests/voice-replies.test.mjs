import test from "node:test";
import assert from "node:assert/strict";
import { voiceReply } from "../src/app/voice-replies.js";

test("voice replies exist in English, Hindi and Hinglish", () => {
  for (const key of ["listening", "stopped", "cancelled", "muted", "unmuted", "handsFreeOn", "handsFreeOff", "hindi", "english", "hinglish", "auto", "bargeInOn", "bargeInOff", "micDenied", "micTimeout", "unsupported"]) {
    assert.ok(voiceReply(key, "en").length > 0, `missing English reply: ${key}`);
    assert.ok(voiceReply(key, "hi").length > 0, `missing Hindi reply: ${key}`);
    assert.ok(voiceReply(key, "hinglish").length > 0, `missing Hinglish reply: ${key}`);
  }
});

test("Hindi replies use Devanagari and unknown languages fall back to English", () => {
  assert.match(voiceReply("stopped", "hi"), /[\u0900-\u097F]/u);
  assert.equal(voiceReply("stopped", "fr"), voiceReply("stopped", "en"));
  assert.equal(voiceReply("does-not-exist", "en"), "");
});
