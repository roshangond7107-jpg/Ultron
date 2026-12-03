import test from "node:test";
import assert from "node:assert/strict";
import { extractWakePhraseCommand, normalizeWakePhraseSettings, readWakePhraseSettings, writeWakePhraseSettings } from "../src/app/wake-phrase.js";

function memoryStorage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) };
}

test("push-to-talk is the default and wake phrase is opt-in", () => {
  assert.deepEqual(readWakePhraseSettings(memoryStorage()), { enabled: false, phrase: "hey oracle" });
});

test("wake phrase settings persist and normalize whitespace", () => {
  const storage = memoryStorage();
  writeWakePhraseSettings({ enabled: true, phrase: "  Hey   Oracle " }, storage);
  assert.deepEqual(readWakePhraseSettings(storage), { enabled: true, phrase: "Hey Oracle" });
});

test("enabled wake phrase accepts only a leading whole phrase", () => {
  const settings = { enabled: true, phrase: "hey oracle" };
  assert.equal(extractWakePhraseCommand("Hey Oracle, open biology notes", settings), "open biology notes");
  assert.equal(extractWakePhraseCommand("please hey oracle open notes", settings), null);
  assert.equal(extractWakePhraseCommand("hey oracles open notes", settings), null);
});

test("disabled wake phrase leaves normal push-to-talk transcript unchanged", () => {
  assert.equal(extractWakePhraseCommand("open biology notes", { enabled: false }), "open biology notes");
});

test("wake phrase settings safely handle invalid values", () => {
  assert.deepEqual(normalizeWakePhraseSettings({ enabled: "yes", phrase: " " }), { enabled: false, phrase: "hey oracle" });
  assert.equal(normalizeWakePhraseSettings({ phrase: "x".repeat(60) }).phrase.length, 40);
});
