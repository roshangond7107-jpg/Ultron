import test from "node:test";
import assert from "node:assert/strict";
import { createModeManager } from "../src/app/mode-manager.js";

function element() {
  const attrs = {};
  return {
    textContent: "",
    setAttribute(name, value) { attrs[name] = value; },
    getAttribute(name) { return attrs[name]; }
  };
}

test("mode toggle persists identity, updates accent state and announces changes", () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const identity = element();
  const button = element();
  const root = { dataset: {} };
  const documentRef = { title: "", documentElement: root };
  const changes = [];
  const manager = createModeManager({
    getStorage: () => storage,
    identity,
    button,
    documentRef,
    onChange: mode => changes.push(mode)
  });

  manager.render();
  assert.equal(identity.textContent, "ORACLE");
  assert.equal(root.dataset.assistantMode, "oracle");
  assert.equal(manager.toggle(), "ULTRON");
  assert.equal(storage.getItem("oracle_mode"), "ULTRON");
  assert.equal(button.getAttribute("aria-pressed"), "true");
  assert.equal(documentRef.title, "ULTRON Assistant");
  assert.deepEqual(changes, ["ORACLE", "ULTRON"]);
});

test("saved mode is restored and invalid stored values fall back to ORACLE", () => {
  const values = new Map([["oracle_mode", "ULTRON"]]);
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const manager = createModeManager({ getStorage: () => storage, identity: element(), button: element(), documentRef: { documentElement: { dataset: {} } } });
  assert.equal(manager.get(), "ULTRON");
  values.set("oracle_mode", "UNKNOWN");
  const fallback = createModeManager({ getStorage: () => storage, identity: element(), button: element(), documentRef: { documentElement: { dataset: {} } } });
  assert.equal(fallback.get(), "ORACLE");
});
