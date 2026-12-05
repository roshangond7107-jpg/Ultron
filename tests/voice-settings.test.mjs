import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_VOICE_SETTINGS,
  normalizeVoiceSettings,
  readVoiceSettings,
  writeVoiceSettings
} from "../src/app/voice-settings.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, String(value))
  };
}

test("voice settings default to speaking with barge-in enabled", () => {
  assert.deepEqual(DEFAULT_VOICE_SETTINGS, { muted: false, previewBeforeRun: false, handsFree: false, bargeIn: true });
  assert.deepEqual(normalizeVoiceSettings(null), DEFAULT_VOICE_SETTINGS);
  assert.deepEqual(normalizeVoiceSettings("bad"), DEFAULT_VOICE_SETTINGS);
  assert.deepEqual(normalizeVoiceSettings({ muted: "yes", bargeIn: false }), { ...DEFAULT_VOICE_SETTINGS, bargeIn: false });
});

test("voice settings persist patches", () => {
  const storage = memoryStorage();
  const next = writeVoiceSettings({ muted: true, previewBeforeRun: true }, storage);
  assert.equal(next.muted, true);
  assert.equal(next.previewBeforeRun, true);
  assert.equal(readVoiceSettings(storage).muted, true);
  assert.equal(readVoiceSettings(storage).bargeIn, true);
});

test("corrupt or unavailable storage falls back to defaults", () => {
  assert.deepEqual(readVoiceSettings(memoryStorage({ oracle_voice_settings: "{oops" })), DEFAULT_VOICE_SETTINGS);
  assert.deepEqual(readVoiceSettings(null), DEFAULT_VOICE_SETTINGS);
  assert.doesNotThrow(() => writeVoiceSettings({ muted: true }, null));
});
