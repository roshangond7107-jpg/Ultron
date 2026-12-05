import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createStudyWorkspace } from "../src/study/study-workspace.js";
import { mountStudyHubPanel } from "../src/ui/study-hub-panel.js";

function memoryStorage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) };
}
class FakeNode {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase(); this.children = []; this.attrs = {};
    this.dataset = {}; this.handlers = {}; this.textContent = ""; this.value = "";
    this.hidden = false; this.className = ""; this.files = []; this.src = ""; this.id = "";
  }
  setAttribute(name, value) { this.attrs[name] = String(value); if (name === "id") this.id = String(value); }
  getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; }
  addEventListener(name, handler) { (this.handlers[name] ||= []).push(handler); }
  append(...nodes) { for (const node of nodes) if (typeof node !== "string") this.children.push(node); }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  findAll(predicate) {
    const out = [];
    const visit = node => { for (const child of node.children) { if (predicate(child)) out.push(child); visit(child); } };
    visit(this); return out;
  }
}
function fakeDocument() { return { createElement: tag => new FakeNode(tag) }; }
function fakeIndexedDB() {
  const stores = new Map();
  const db = {
    objectStoreNames: { contains: name => stores.has(name) },
    createObjectStore(name) { stores.set(name, new Map()); return {}; },
    transaction(names) {
      const tx = {
        oncomplete: null, onerror: null, onabort: null,
        objectStore(name) {
          const data = stores.get(name);
          return {
            put: value => request(() => { data.set(value.id, structuredClone(value)); return value.id; }),
            get: id => request(() => data.has(id) ? structuredClone(data.get(id)) : undefined),
            getAll: () => request(() => [...data.values()].map(value => structuredClone(value))),
            delete: id => request(() => data.delete(id))
          };
        }
      };
      function request(operation) {
        const req = {};
        queueMicrotask(() => {
          try { req.result = operation(); req.onsuccess?.(); }
          catch (error) { req.error = error; req.onerror?.(); tx.onerror?.(); }
          finally { tx.oncomplete?.(); }
        });
        return req;
      }
      return tx;
    }
  };
  return { open() { const req = {}; queueMicrotask(() => { req.result = db; req.onupgradeneeded?.(); req.onsuccess?.(); }); return req; } };
}

test("current Study Hub imports records, searches local chunks and saves safe links", async () => {
  const originalIndexedDB = globalThis.indexedDB;
  globalThis.indexedDB = fakeIndexedDB();
  try {
    const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000 });
    study.notes.add("Mitochondria", "Mitochondria produce ATP during cellular respiration.", ["Biology"]);
    const mount = new FakeNode("div");
    mountStudyHubPanel({ mount, study, documentRef: fakeDocument(), confirmAction: () => true });

    const importButton = mount.findAll(node => node.tagName === "BUTTON" && node.textContent === "IMPORT SAVED STUDY DATA")[0];
    const urlInput = mount.findAll(node => node.getAttribute("aria-label") === "Knowledge source URL")[0];
    const linkTitleInput = mount.findAll(node => node.getAttribute("aria-label") === "Knowledge link title")[0];
    const saveLinkButton = mount.findAll(node => node.tagName === "BUTTON" && node.textContent === "SAVE LINK AS SOURCE")[0];
    const searchInput = mount.findAll(node => node.getAttribute("aria-label") === "Search personal knowledge")[0];
    const searchButton = mount.findAll(node => node.tagName === "BUTTON" && node.textContent === "SEARCH PERSONAL KNOWLEDGE")[0];
    assert.ok(importButton, "explicit import control should be present");
    assert.ok(urlInput && linkTitleInput && saveLinkButton, "safe link saving controls should be present");
    assert.ok(searchInput, "knowledge search input should be present");
    assert.ok(searchButton, "knowledge search action should be present");

    await importButton.handlers.click[0]();
    searchInput.value = "mitochondria ATP";
    await searchButton.handlers.click[0]();
    assert.ok(mount.findAll(node => node.textContent.includes("Mitochondria produce ATP during cellular respiration.")).length,
      "search should render the imported source chunk");

    urlInput.value = "https://example.org/biology";
    linkTitleInput.value = "Biology resource";
    await saveLinkButton.handlers.click[0]();
    const savedStatus = mount.findAll(node => node.getAttribute("role") === "status")
      .find(node => node.textContent.includes("Saved Biology resource"));
    assert.ok(savedStatus, "link saving should confirm the URL was stored without fetching the page");
  } finally {
    if (originalIndexedDB === undefined) delete globalThis.indexedDB;
    else globalThis.indexedDB = originalIndexedDB;
  }
});

test("all local knowledge modules are precached for offline Study Hub use", async () => {
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  for (const asset of [
    "src/study/knowledge-schema.js", "src/study/knowledge-store.js",
    "src/study/knowledge-chunker.js", "src/study/knowledge-ingest.js",
    "src/study/knowledge-retrieval.js"
  ]) assert.ok(worker.includes("'" + asset + "'"), asset + " must be available offline");
});
