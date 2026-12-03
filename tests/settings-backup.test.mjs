import test from "node:test";
import assert from "node:assert/strict";
import { createSettingsBackup, validateSettingsBackup, applySettingsBackup } from "../src/ui/settings-backup.js";

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    snapshot: () => Object.fromEntries(values)
  };
}

const backup = {
  format: "oracle-settings",
  version: 1,
  createdAt: "2026-12-03T00:00:00.000Z",
  settings: {
    oracle_mode: "ULTRON",
    oracle_response_language: "hinglish",
    oracle_display_preferences: JSON.stringify({ theme: "blue", fontSize: "large" }),
    oracle_reply_preferences: JSON.stringify({ humour: "low", responseLength: "short" })
  }
};

test("settings export includes only allowlisted preference keys", () => {
  const storage = memoryStorage({
    oracle_mode: "ORACLE",
    oracle_display_preferences: JSON.stringify({ theme: "classic", fontSize: "normal" }),
    notes: JSON.stringify([{ text: "private study note" }]),
    AI_API_KEY: "must-not-export"
  });
  const result = createSettingsBackup(storage);
  assert.equal(result.format, "oracle-settings");
  assert.deepEqual(Object.keys(result.settings), ["oracle_mode", "oracle_display_preferences"]);
  assert.equal(JSON.stringify(result).includes("must-not-export"), false);
  assert.equal(JSON.stringify(result).includes("private study note"), false);
});

test("settings import validates and applies preferences without changing study data", () => {
  const storage = memoryStorage({ notes: JSON.stringify([{ text: "keep this" }]), oracle_mode: "ORACLE" });
  const result = applySettingsBackup(storage, backup);
  assert.equal(result.ok, true);
  assert.equal(storage.getItem("oracle_mode"), "ULTRON");
  assert.equal(storage.getItem("notes"), JSON.stringify([{ text: "keep this" }]));
});

test("settings import rejects unknown keys and invalid values", () => {
  assert.equal(validateSettingsBackup({ ...backup, settings: { ...backup.settings, notes: "[]" } }).ok, false);
  assert.equal(validateSettingsBackup({ ...backup, settings: { oracle_mode: "ROOT" } }).ok, false);
  assert.equal(validateSettingsBackup({ format: "other", version: 1, settings: {} }).ok, false);
});

test("settings import rolls back already written keys after a storage failure", () => {
  const base = memoryStorage({ oracle_mode: "ORACLE" });
  let writes = 0;
  const storage = {
    getItem: base.getItem,
    setItem(key, value) { writes++; if (writes === 2) throw new Error("quota"); base.setItem(key, value); },
    removeItem: base.removeItem
  };
  const result = applySettingsBackup(storage, backup);
  assert.equal(result.ok, false);
  assert.equal(base.getItem("oracle_mode"), "ORACLE");
});

test("settings export refuses invalid saved preferences instead of silently exporting them", () => {
  const storage = memoryStorage({ oracle_display_preferences: JSON.stringify({ theme: "unknown", fontSize: "large" }) });
  assert.throws(() => createSettingsBackup(storage), /invalid/);
});
