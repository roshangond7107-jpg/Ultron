import test from "node:test";
import assert from "node:assert/strict";
import { createThemeController, mountThemeControl, normalizeTheme, readStoredTheme, THEME_STORAGE_KEY } from "../src/ui/theme-controller.js";

function makeStorage(initial = null, { throwing = false } = {}) {
  const map = new Map();
  if (initial !== null) map.set(THEME_STORAGE_KEY, initial);
  return {
    getItem: key => { if (throwing) throw new Error("storage blocked"); return map.has(key) ? map.get(key) : null; },
    setItem: (key, value) => { if (throwing) throw new Error("storage blocked"); map.set(key, value); },
    snapshot: () => Object.fromEntries(map)
  };
}

function makeDocument() {
  const documentElement = { dataset: {} };
  const header = { children: [], appendChild(node) { this.children.push(node); } };
  const button = {
    dataset: {},
    attrs: {},
    handlers: {},
    set textContent(value) { this._text = String(value); },
    get textContent() { return this._text || ""; },
    setAttribute(name, value) { this.attrs[name] = String(value); },
    getAttribute(name) { return this.attrs[name] ?? null; },
    addEventListener(name, fn) { (this.handlers[name] ||= []).push(fn); },
    click() { for (const fn of this.handlers.click || []) fn(); }
  };
  return {
    documentElement,
    defaultView: {},
    querySelector: selector => (selector === "header" ? header : null),
    createElement: () => ({ ...button, attrs: {}, handlers: {}, dataset: {}, setAttribute: button.setAttribute, getAttribute: button.getAttribute, addEventListener: button.addEventListener, click: button.click, appendChild() {} }),
    header,
    button
  };
}

test("theme defaults to the holographic HUD and toggles back to the classic skin", () => {
  const doc = makeDocument();
  const storage = makeStorage();
  const controller = createThemeController({ documentRef: doc, storage, button: doc.button });

  assert.equal(controller.getTheme(), "jarvis");
  assert.equal(doc.documentElement.dataset.uiTheme, "jarvis");
  assert.match(doc.button.textContent, /JARVIS/);
  assert.equal(doc.button.getAttribute("aria-pressed"), "true");

  assert.equal(controller.toggle(), "classic");
  assert.equal(doc.documentElement.dataset.uiTheme, "classic");
  assert.match(doc.button.textContent, /CLASSIC/);
  assert.equal(doc.button.getAttribute("aria-pressed"), "false");
  assert.equal(storage.snapshot()[THEME_STORAGE_KEY], "classic");

  assert.equal(controller.toggle(), "jarvis");
  assert.equal(doc.documentElement.dataset.uiTheme, "jarvis");
  assert.equal(storage.snapshot()[THEME_STORAGE_KEY], "jarvis");
});

test("an existing preference is restored and an unknown value falls back safely", () => {
  const doc = makeDocument();
  assert.equal(readStoredTheme(makeStorage("classic")), "classic");
  assert.equal(readStoredTheme(makeStorage("unknown")), "jarvis");
  assert.equal(normalizeTheme(null), "jarvis");

  const restored = createThemeController({ documentRef: doc, storage: makeStorage("classic") });
  assert.equal(restored.getTheme(), "classic");
  assert.equal(doc.documentElement.dataset.uiTheme, "classic");

  const blocked = makeStorage("classic", { throwing: true });
  assert.equal(readStoredTheme(blocked), "jarvis");
  assert.doesNotThrow(() => createThemeController({ documentRef: makeDocument(), storage: blocked }));
});

test("switching ORACLE/ULTRON mode never resets the chosen theme", () => {
  const doc = makeDocument();
  const controller = createThemeController({ documentRef: doc, storage: makeStorage() });
  controller.setTheme("classic");

  doc.documentElement.dataset.assistantMode = "ultron";
  assert.equal(controller.getTheme(), "classic");
  assert.equal(doc.documentElement.dataset.uiTheme, "classic");

  controller.setTheme("jarvis");
  doc.documentElement.dataset.assistantMode = "oracle";
  assert.equal(controller.getTheme(), "jarvis");
});

test("mounted theme button changes the skin on click and notifies subscribers", () => {
  const doc = makeDocument();
  const changes = [];
  const controller = mountThemeControl({ documentRef: doc, storage: makeStorage() });
  const unsubscribe = controller.onChange(event => changes.push(event.theme));

  assert.equal(doc.documentElement.dataset.uiTheme, "jarvis");
  assert.equal(doc.header.children.length, 1);
  assert.equal(doc.header.children[0].id, "themeToggle");

  doc.header.children[0].click();
  assert.equal(doc.documentElement.dataset.uiTheme, "classic");
  assert.deepEqual(changes, ["classic"]);

  unsubscribe();
  doc.header.children[0].click();
  assert.deepEqual(changes, ["classic"]);
  assert.equal(doc.documentElement.dataset.uiTheme, "jarvis");
});
