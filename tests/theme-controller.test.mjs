import test from "node:test";
import assert from "node:assert/strict";
import { createThemeController, mountThemeControl, normalizeTheme, readStoredTheme, THEME_STORAGE_KEY } from "../src/ui/theme-controller.js";

function makeStorage(initial = null, { throwing = false } = {}) {
  const map = new Map();
  if (initial !== null) map.set(THEME_STORAGE_KEY, initial);
  return {
    getItem: key => { if (throwing) throw new Error("storage blocked"); return map.has(key) ? map.get(key) : null; },
    setItem: (key, value) => { if (throwing) throw new Error("storage blocked"); map.set(key, value); },
    removeItem: key => { if (throwing) throw new Error("storage blocked"); map.delete(key); },
    snapshot: () => Object.fromEntries(map)
  };
}

function makeDocument() {
  const documentElement = { dataset: {} };
  const header = { children: [], appendChild(node) { this.children.push(node); } };
  return {
    documentElement,
    defaultView: {},
    querySelector: selector => (selector === "header" ? header : null),
    header
  };
}

test("classic theme is removed so the controller always stays on the unified jarvis workspace", () => {
  const doc = makeDocument();
  const storage = makeStorage("classic");
  const controller = createThemeController({ documentRef: doc, storage });

  assert.equal(controller.getTheme(), "jarvis");
  assert.equal(doc.documentElement.dataset.uiTheme, "jarvis");
  assert.equal(storage.snapshot()[THEME_STORAGE_KEY], undefined);

  assert.equal(controller.setTheme("classic"), "jarvis");
  assert.equal(controller.toggle(), "jarvis");
  assert.equal(doc.documentElement.dataset.uiTheme, "jarvis");
});

test("legacy classic preference is cleared safely and unknown or blocked storage returns jarvis", () => {
  const legacy = makeStorage("classic");
  assert.equal(readStoredTheme(legacy), "jarvis");
  assert.equal(legacy.snapshot()[THEME_STORAGE_KEY], undefined);
  assert.equal(readStoredTheme(makeStorage("unknown")), "jarvis");
  assert.equal(normalizeTheme("classic"), "jarvis");
  assert.equal(normalizeTheme(null), "jarvis");

  const blocked = makeStorage("classic", { throwing: true });
  assert.equal(readStoredTheme(blocked), "jarvis");
  assert.doesNotThrow(() => createThemeController({ documentRef: makeDocument(), storage: blocked }));
});

test("switching ORACLE/ULTRON mode keeps the unified theme active", () => {
  const doc = makeDocument();
  const controller = createThemeController({ documentRef: doc, storage: makeStorage() });

  doc.documentElement.dataset.assistantMode = "ultron";
  assert.equal(controller.getTheme(), "jarvis");
  assert.equal(doc.documentElement.dataset.uiTheme, "jarvis");

  doc.documentElement.dataset.assistantMode = "oracle";
  assert.equal(controller.getTheme(), "jarvis");
});

test("mountThemeControl enforces jarvis without adding a themeToggle button to header", () => {
  const doc = makeDocument();
  const changes = [];
  const controller = mountThemeControl({ documentRef: doc, storage: makeStorage("classic") });
  const unsubscribe = controller.onChange(event => changes.push(event.theme));

  assert.equal(doc.documentElement.dataset.uiTheme, "jarvis");
  assert.equal(doc.header.children.length, 0);
  assert.equal(controller.button, null);

  controller.toggle();
  assert.deepEqual(changes, ["jarvis"]);
  unsubscribe();
});
