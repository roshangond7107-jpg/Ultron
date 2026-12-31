import test from "node:test";
import assert from "node:assert/strict";
import {
  extractWakePhraseCommand,
  normalizeWakePhraseSettings,
  readWakePhraseSettings,
  writeWakePhraseSettings
} from "../src/app/wake-phrase.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, String(value))
  };
}

test("wake phrase settings normalize and persist", () => {
  assert.deepEqual(normalizeWakePhraseSettings(null), { enabled: false, phrase: "hey oracle" });
  assert.deepEqual(normalizeWakePhraseSettings({ enabled: true, phrase: "  hey   ultron  " }), { enabled: true, phrase: "hey ultron" });
  const storage = memoryStorage();
  const saved = writeWakePhraseSettings({ enabled: true, phrase: "ok oracle" }, storage);
  assert.deepEqual(saved, { enabled: true, phrase: "ok oracle" });
  assert.deepEqual(readWakePhraseSettings(storage), saved);
  assert.deepEqual(readWakePhraseSettings(memoryStorage({ oracle_voice_wake_phrase: "{" })), { enabled: false, phrase: "hey oracle" });
});

test("wake phrase is optional and disabled by default", () => {
  assert.equal(extractWakePhraseCommand("add task biology", { enabled: false, phrase: "hey oracle" }), "add task biology");
});

test("wake phrase strips the prefix and returns the command", () => {
  const settings = { enabled: true, phrase: "hey oracle" };
  assert.equal(extractWakePhraseCommand("hey oracle add task biology", settings), "add task biology");
  assert.equal(extractWakePhraseCommand("Hey Oracle, set a timer for 5 minutes", settings), "set a timer for 5 minutes");
  assert.equal(extractWakePhraseCommand("hey oracle", settings), "");
});

test("commands without the wake phrase or with a partial word are ignored", () => {
  const settings = { enabled: true, phrase: "hey oracle" };
  assert.equal(extractWakePhraseCommand("add task biology", settings), null);
  assert.equal(extractWakePhraseCommand("hey oracles add task", settings), null);
  assert.equal(extractWakePhraseCommand("", settings), "");
  assert.equal(extractWakePhraseCommand(null, settings), "");
});

test("default wake phrase accepts natural spoken English, wake, and Hindi variants", () => {
  const settings = { enabled: true, phrase: "hey oracle" };
  assert.equal(extractWakePhraseCommand("wake open study hub", settings), "open study hub");
  assert.equal(extractWakePhraseCommand("Hey, Oracle! start timer", settings), "start timer");
  assert.equal(extractWakePhraseCommand("ok oracle show tasks", settings), "show tasks");
  assert.equal(extractWakePhraseCommand("ओरेकल नोट्स दिखाओ", settings), "नोट्स दिखाओ");
  assert.equal(extractWakePhraseCommand("wakeup now", settings), null);
});
