import test from "node:test";
import assert from "node:assert/strict";
import {
  createVoiceProfileManager,
  normalizeVoiceProfile,
  voiceLanguageLabel
} from "../src/app/voice-profile.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, String(value)),
    dump: () => Object.fromEntries(data)
  };
}

function control(value = "") {
  const listeners = {};
  return {
    value,
    listeners,
    addEventListener(type, handler) { (listeners[type] ||= []).push(handler); },
    fire(type) { for (const handler of listeners[type] || []) handler({ target: this }); }
  };
}

test("voice profile normalization clamps unsafe values", () => {
  assert.deepEqual(normalizeVoiceProfile(null), { language: "auto", rate: 1, pitch: 1, volume: 1, voiceURI: "" });
  const profile = normalizeVoiceProfile({ language: "fr-FR", rate: 99, pitch: 9, volume: -2, voiceURI: 7 });
  assert.equal(profile.language, "auto");
  assert.equal(profile.rate, 1);
  assert.equal(profile.pitch, 1.5);
  assert.equal(profile.volume, 0);
  assert.equal(profile.voiceURI, "");
  assert.equal(normalizeVoiceProfile({ language: "hi-IN", rate: 1.15, pitch: 0.9, volume: 0.4, voiceURI: "hi-1" }).language, "hi-IN");
});

test("voice language labels describe auto, Hindi and English", () => {
  assert.match(voiceLanguageLabel("auto"), /Auto/);
  assert.equal(voiceLanguageLabel("hi-IN"), "Hindi");
  assert.equal(voiceLanguageLabel("en-IN"), "English");
});

test("profiles are stored separately for ORACLE and ULTRON", () => {
  const storage = memoryStorage();
  const manager = createVoiceProfileManager({ getStorage: () => storage, getMode: () => "ORACLE" });
  manager.setProfile("ORACLE", { language: "hi-IN", rate: 1.15 });
  assert.equal(manager.getProfile("ORACLE").language, "hi-IN");
  assert.equal(manager.getProfile("ORACLE").rate, 1.15);
  assert.equal(manager.getProfile("ULTRON").language, "auto");
  const saved = JSON.parse(storage.getItem("oracle_voice_profiles"));
  assert.equal(saved.ORACLE.language, "hi-IN");
  assert.equal(saved.ULTRON.language, "auto");
});

test("legacy voice language is migrated into the ORACLE profile", () => {
  const storage = memoryStorage({ oracle_voice_language: "hi-IN" });
  const manager = createVoiceProfileManager({ getStorage: () => storage, getMode: () => "ORACLE" });
  assert.equal(manager.get().language, "hi-IN");
});

test("controls update the active profile and status", () => {
  const storage = memoryStorage();
  const language = control("auto");
  const rate = control("1");
  const pitch = control("1");
  const volume = control("1");
  const voice = control("");
  const status = { textContent: "" };
  const manager = createVoiceProfileManager({
    getStorage: () => storage,
    getMode: () => "ULTRON",
    languageControl: language,
    rateControl: rate,
    pitchControl: pitch,
    volumeControl: volume,
    voiceControl: voice,
    statusControl: status
  });

  language.value = "hi-IN";
  rate.value = "1.15";
  pitch.value = "0.9";
  volume.value = "0.5";
  voice.value = "hi-voice";
  language.fire("change");
  rate.fire("change");
  pitch.fire("input");
  volume.fire("input");
  voice.fire("change");

  const profile = manager.get();
  assert.deepEqual(profile, { language: "hi-IN", rate: 1.15, pitch: 0.9, volume: 0.5, voiceURI: "hi-voice" });
  assert.match(status.textContent, /Hindi/);
  assert.match(status.textContent, /1.15/);
});

test("apply writes the profile back to the controls on mode change", () => {
  const storage = memoryStorage();
  const language = control("auto");
  const manager = createVoiceProfileManager({ getStorage: () => storage, getMode: () => "ORACLE", languageControl: language });
  manager.setProfile("ORACLE", { language: "hi-IN" });
  manager.setProfile("ULTRON", { language: "en-IN" });
  manager.apply("ORACLE");
  assert.equal(language.value, "hi-IN");
  manager.apply("ULTRON");
  assert.equal(language.value, "en-IN");
});

test("corrupt storage falls back to defaults without throwing", () => {
  const storage = memoryStorage({ oracle_voice_profiles: "{not-json" });
  const manager = createVoiceProfileManager({ getStorage: () => storage, getMode: () => "ORACLE" });
  assert.equal(manager.get().language, "auto");
  const throwing = createVoiceProfileManager({ getStorage: () => { throw new Error("blocked"); } });
  assert.equal(throwing.get().language, "auto");
});
