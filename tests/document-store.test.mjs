import test from "node:test";
import assert from "node:assert/strict";
import { createDocumentStore } from "../src/study/document-store.js";

function fakeIndexedDB() {
  const data = new Map();
  const db = {
    objectStoreNames: { contains: name => name === "documents" },
    createObjectStore() { return {}; },
    transaction() {
      const tx = { oncomplete: null, onerror: null, onabort: null };
      tx.objectStore = () => ({
        put(value) { return request(() => { data.set(value.id, structuredClone(value)); return value.id; }); },
        get(id) { return request(() => data.has(id) ? structuredClone(data.get(id)) : undefined); },
        getAll() { return request(() => [...data.values()].map(value => structuredClone(value))); },
        delete(id) { return request(() => data.delete(id)); }
      });
      function request(operation) {
        const result = {};
        queueMicrotask(() => {
          try { result.result = operation(); result.onsuccess?.(); tx.oncomplete?.(); }
          catch (error) { result.error = error; result.onerror?.(); tx.onerror?.(); }
        });
        return result;
      }
      return tx;
    }
  };
  return { open() { const request = {}; queueMicrotask(() => { request.result = db; request.onupgradeneeded?.(); request.onsuccess?.(); }); return request; } };
}

test("stores extracted text locally and retrieves it after recreating the store", async () => {
  let now = 1000;
  const indexedDB = fakeIndexedDB();
  const first = createDocumentStore({ indexedDB, now: () => now });
  await first.save({ id: "pdf-1", name: "Biology.pdf", text: "Page one text", pageCount: 3, pagesExtracted: 3 });
  now = 2000;
  const second = createDocumentStore({ indexedDB, now: () => now });
  const saved = await second.get("pdf-1");
  assert.equal(saved.text, "Page one text");
  assert.equal(saved.createdAt, 1000);
  assert.equal(saved.updatedAt, 1000);
});

test("lists metadata only and sorts most recently updated first", async () => {
  let now = 100;
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => now });
  await store.save({ id: "a", name: "A.pdf", text: "private extracted text" });
  now = 200;
  await store.save({ id: "b", name: "B.pdf", text: "other text" });
  const rows = await store.list();
  assert.deepEqual(rows.map(row => row.id), ["b", "a"]);
  assert.equal("text" in rows[0], false);
});

test("updates a saved document without changing its original creation time", async () => {
  let now = 100;
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => now });
  await store.save({ id: "pdf-1", name: "Old.pdf", text: "old" });
  now = 200;
  await store.save({ id: "pdf-1", name: "New.pdf", text: "new" });
  const saved = await store.get("pdf-1");
  assert.equal(saved.name, "New.pdf");
  assert.equal(saved.text, "new");
  assert.equal(saved.createdAt, 100);
  assert.equal(saved.updatedAt, 200);
});

test("enforces record and extracted-text limits without silently evicting saved data", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), maxRecords: 1, maxTextChars: 8 });
  await store.save({ id: "one", name: "One.pdf", text: "12345678" });
  await assert.rejects(() => store.save({ id: "two", name: "Two.pdf", text: "ok" }), /library is full/);
  await assert.rejects(() => store.save({ id: "one", name: "One.pdf", text: "123456789" }), /5 MB safety limit/);
  assert.equal((await store.get("one")).text, "12345678");
});

test("removes saved text explicitly and handles missing IDs", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  await store.save({ id: "pdf-1", name: "Private.pdf", text: "local only" });
  assert.equal(await store.remove("pdf-1"), true);
  assert.equal(await store.get("pdf-1"), null);
  assert.equal(await store.remove("missing"), false);
});

test("rejects invalid records and reports unavailable IndexedDB", async () => {
  const store = createDocumentStore({ indexedDB: null });
  await assert.rejects(() => store.save({ id: "../unsafe", name: "Bad.pdf", text: "" }), /id, name and extracted text/);
  await assert.rejects(() => store.list(), /IndexedDB is unavailable/);
});
