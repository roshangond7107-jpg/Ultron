import test from "node:test";
import assert from "node:assert/strict";
import { createDisplayPreferences, normalizeDisplayPreferences } from "../src/ui/display-preferences.js";

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) };
}
function control() {
  const listeners = {};
  return { value: "", addEventListener: (event, fn) => { listeners[event] = fn; }, change: value => { this.value = value; listeners.change?.(); } };
}

test("display theme and font size are restored from local settings", () => {
  const saved = storage({ oracle_display_preferences: JSON.stringify({ theme: "blue", fontSize: "large" }) });
  const root = { dataset: {} };
  const manager = createDisplayPreferences({ getStorage: () => saved, documentRef: { documentElement: root } });
  assert.deepEqual(manager.get(), { theme: "blue", fontSize: "large" });
  assert.equal(root.dataset.uiTheme, "blue");
  assert.equal(root.dataset.fontSize, "large");
});

test("display controls persist changes and update document attributes", () => {
  const saved = storage();
  const root = { dataset: {} };
  const theme = { value: "", addEventListener(event, fn) { this.listener = fn; } };
  const size = { value: "", addEventListener(event, fn) { this.listener = fn; } };
  const manager = createDisplayPreferences({ getStorage: () => saved, documentRef: { documentElement: root }, themeControl: theme, fontControl: size });
  theme.value = "high-contrast"; theme.listener();
  size.value = "small"; size.listener();
  assert.deepEqual(manager.get(), { theme: "high-contrast", fontSize: "small" });
  assert.equal(root.dataset.uiTheme, "high-contrast");
  assert.equal(JSON.parse(saved.getItem("oracle_display_preferences")).fontSize, "small");
});

test("invalid display preferences fall back to safe defaults", () => {
  assert.deepEqual(normalizeDisplayPreferences({ theme: "unknown", fontSize: "giant" }), { theme: "classic", fontSize: "normal" });
});
