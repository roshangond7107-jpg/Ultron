import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createLegacyStore } from "../src/app/legacy-store.js";
import { createModeManager } from "../src/app/mode-manager.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, String(value))
  };
}

test("legacy store preserves existing keys and in-memory fallback behavior", () => {
  const storage = memoryStorage({ oracle_tasks: JSON.stringify(["one"]) });
  const store = createLegacyStore({ getStorage: () => storage });
  assert.deepEqual(store.get("tasks"), ["one"]);
  store.set("notes", ["biology"]);
  assert.deepEqual(store.get("notes"), ["biology"]);
  const fallback = createLegacyStore({ getStorage: () => { throw new Error("blocked"); } });
  fallback.set("tasks", ["offline"]);
  assert.deepEqual(fallback.get("tasks"), ["offline"]);
});

test("mode manager persists mode and updates the existing accessible UI contract", () => {
  const storage = memoryStorage({ oracle_mode: "invalid" });
  const identity = { textContent: "" };
  const attrs = {};
  const button = { textContent: "", setAttribute: (key, value) => { attrs[key] = value; } };
  const documentRef = { title: "", documentElement: { dataset: {} } };
  const manager = createModeManager({ getStorage: () => storage, identity, button, documentRef });
  assert.equal(manager.get(), "ORACLE");
  manager.render();
  assert.equal(button.textContent, "MODE: ORACLE");
  assert.equal(attrs["aria-pressed"], "false");
  assert.equal(manager.toggle(), "ULTRON");
  assert.equal(storage.getItem("oracle_mode"), "ULTRON");
  assert.equal(identity.textContent, "ULTRON");
  assert.equal(documentRef.title, "ULTRON Assistant");
  assert.equal(documentRef.documentElement.dataset.assistantMode, "ultron");
});

test("service worker precaches all extracted app modules", async () => {
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  for (const asset of ["src/app/main.js", "src/app/legacy-store.js", "src/app/mode-manager.js", "src/app/safe-calculator.js"]) {
    assert.ok(worker.includes(asset), `missing offline app module: ${asset}`);
  }
});
