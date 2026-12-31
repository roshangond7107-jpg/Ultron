import test from "node:test";
import assert from "node:assert/strict";
import { canInterruptWhileSpeaking, isLikelyEcho, isVoiceControl, normalizeEchoText, parseVoiceControl } from "../src/app/voice-commands.js";

test("English voice controls stop listening and speech", () => {
  assert.equal(parseVoiceControl("stop listening"), "stop-listening");
  assert.equal(parseVoiceControl("Stop the microphone."), "stop-listening");
  assert.equal(parseVoiceControl("cancel voice"), "cancel-listening");
  assert.equal(parseVoiceControl("stop talking"), "stop-speaking");
  assert.equal(parseVoiceControl("chup ho jao"), "stop-speaking");
});

test("Hindi and Hinglish voice controls are understood", () => {
  assert.equal(parseVoiceControl("सुनना बंद करो"), "stop-listening");
  assert.equal(parseVoiceControl("माइक बंद करो"), "stop-listening");
  assert.equal(parseVoiceControl("बोलना बंद करो"), "stop-speaking");
  assert.equal(parseVoiceControl("आवाज़ बंद करो"), "stop-speaking");
  assert.equal(parseVoiceControl("hindi mein bolo"), "language-hi");
  assert.equal(parseVoiceControl("english mein bolo"), "language-en");
  assert.equal(parseVoiceControl("hinglish mein bolo"), "language-hinglish");
  assert.equal(parseVoiceControl("awaaz chalu karo"), "unmute");
});

test("voice mode, wake phrase, preview and barge-in controls parse", () => {
  assert.equal(parseVoiceControl("hands-free on"), "hands-free-on");
  assert.equal(parseVoiceControl("wake word off"), "hands-free-off");
  assert.equal(parseVoiceControl("preview on"), "preview-on");
  assert.equal(parseVoiceControl("review voice commands off"), "preview-off");
  assert.equal(parseVoiceControl("barge-in on"), "barge-in-on");
  assert.equal(parseVoiceControl("barge in off"), "barge-in-off");
  assert.equal(parseVoiceControl("voice help"), "voice-help");
  assert.equal(parseVoiceControl("what can I say?"), "voice-help");
});

test("normal commands are not mistaken for voice controls", () => {
  for (const text of ["add task revise biology", "set a timer for 5 minutes", "my tasks", "help", "", null, undefined, 42]) {
    assert.equal(parseVoiceControl(text), null, `unexpected control for ${String(text)}`);
    assert.equal(isVoiceControl(text), false);
  }
});

test("controls tolerate extra whitespace, punctuation and casing", () => {
  assert.equal(parseVoiceControl("  STOP   LISTENING!!  "), "stop-listening");
  assert.equal(parseVoiceControl("Mute yourself."), "mute");
  assert.equal(parseVoiceControl("SPEAK IN HINDI"), "language-hi");
});

test("speaking replies are protected from self-echo", () => {
  assert.equal(canInterruptWhileSpeaking({ speaking: false, bargeIn: false }), true);
  assert.equal(canInterruptWhileSpeaking({ speaking: true, bargeIn: false, action: "stop-listening" }), false);
  assert.equal(canInterruptWhileSpeaking({ speaking: true, bargeIn: true, action: "stop-listening" }), true);
  assert.equal(canInterruptWhileSpeaking({ speaking: true, bargeIn: true, command: "add task revise biology" }), false);
  assert.equal(canInterruptWhileSpeaking({ speaking: true, bargeIn: true, wakePhraseEnabled: true, command: "add task revise biology" }), true);
});

test("echo detection ignores punctuation, casing and stale speech", () => {
  const now = 1_000_000;
  const spoken = [{ text: "Task added.", at: now - 1000 }, { text: "Anything else?", at: now - 800 }];
  assert.equal(normalizeEchoText("  Task   ADDED!! "), "task added");
  assert.equal(isLikelyEcho("task added", spoken, now), true);
  assert.equal(isLikelyEcho("Task added.", spoken, now), true);
  assert.equal(isLikelyEcho("task added", spoken, now + 20_000), false);
  assert.equal(isLikelyEcho("add another task", spoken, now), false);
  assert.equal(isLikelyEcho("", spoken, now), false);
  assert.equal(isLikelyEcho("task added", [], now), false);
});

test("voice controls accept natural stop aliases and suppress clipped TTS tail echoes", () => {
  assert.equal(parseVoiceControl("be quiet"), "stop-speaking");
  assert.equal(parseVoiceControl("ok stop"), "stop-speaking");
  assert.equal(parseVoiceControl("pause speaking"), "stop-speaking");
  assert.equal(parseVoiceControl("ruk jao"), "stop-speaking");
  assert.equal(parseVoiceControl("रुक जाओ"), "stop-speaking");

  const now = 2_000_000;
  const spoken = [{ text: "Your morning study routine is ready to start.", at: now - 900 }];
  assert.equal(isLikelyEcho("study routine is ready to start", spoken, now), true);
  assert.equal(isLikelyEcho("start", spoken, now), false);
});
