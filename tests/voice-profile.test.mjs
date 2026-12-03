import test from "node:test";
import assert from "node:assert/strict";
import { createVoiceProfileManager, normalizeVoiceProfile } from "../src/app/voice-profile.js";

function fakeStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    snapshot() { return Object.fromEntries(values); }
  };
}

test("voice profiles persist independently for ORACLE and ULTRON", () => {
  const storage = fakeStorage();
  let mode = "ORACLE";
  const manager = createVoiceProfileManager({ getMode: () => mode, getStorage: () => storage });
  manager.setProfile("ORACLE", { language: "hi-IN", rate: 0.85 });
  manager.setProfile("ULTRON", { language: "en-IN", rate: 1.15 });
  mode = "ULTRON";
  assert.deepEqual(manager.get(), { language: "en-IN", rate: 1.15, voiceURI: "" });
  mode = "ORACLE";
  assert.deepEqual(manager.get(), { language: "hi-IN", rate: 0.85, voiceURI: "" });
  const restored = createVoiceProfileManager({ getMode: () => "ULTRON", getStorage: () => storage });
  assert.deepEqual(restored.get(), { language: "en-IN", rate: 1.15, voiceURI: "" });
});

test("legacy voice language is migrated to the ORACLE profile", () => {
  const storage = fakeStorage({ oracle_voice_language: "hi-IN" });
  const manager = createVoiceProfileManager({ getMode: () => "ORACLE", getStorage: () => storage });
  assert.deepEqual(manager.get(), { language: "hi-IN", rate: 1, voiceURI: "" });
  assert.deepEqual(JSON.parse(storage.getItem("oracle_voice_profiles")).ORACLE, { language: "hi-IN", rate: 1, voiceURI: "" });
});

test("invalid language and speech rate fall back safely", () => {
  assert.deepEqual(normalizeVoiceProfile({ language: "xx-XX", rate: 9 }), { language: "en-IN", rate: 1, voiceURI: "" });
});

test("applying a mode updates controls and the visible profile label", () => {
  const listeners = {};
  const language = { value: "", addEventListener(name, fn) { listeners["language:" + name] = fn; } };
  const rate = { value: "", addEventListener(name, fn) { listeners["rate:" + name] = fn; } };
  const status = { textContent: "" };
  const voice = { value: "", addEventListener(name, fn) { listeners["voice:" + name] = fn; } };
  const manager = createVoiceProfileManager({ getMode: () => "ULTRON", getStorage: () => fakeStorage(), languageControl: language, rateControl: rate, voiceControl: voice, statusControl: status });
  manager.setProfile("ULTRON", { language: "hi-IN", rate: 1.15, voiceURI: "voice-uk-1" });
  manager.apply("ULTRON");
  assert.equal(language.value, "hi-IN");
  assert.equal(rate.value, "1.15");
  assert.equal(voice.value, "voice-uk-1");
  assert.match(status.textContent, /ULTRON/);
});
