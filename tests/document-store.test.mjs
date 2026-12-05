import test from "node:test";
import assert from "node:assert/strict";
import { createDocumentStore } from "../src/study/document-store.js";

function fakeIndexedDB() {
  const data = new Map();
  const db = {
    objectStoreNames: { contains: name => name === "documents" },
    createObjectStore() { return {}; },
    transaction() {
      const tx = {
        oncomplete: null,
        onerror: null,
        onabort: null,
        objectStore() {
          return {
            put: value => request(() => { data.set(value.id, structuredClone(value)); return value.id; }),
            get: id => request(() => data.has(id) ? structuredClone(data.get(id)) : undefined),
            getAll: () => request(() => [...data.values()].map(value => structuredClone(value))),
            delete: id => request(() => data.delete(id)),
            clear: () => request(() => data.clear())
          };
        }
      };
      function request(operation) {
        const req = {};
        queueMicrotask(() => {
          try {
            req.result = operation();
            req.onsuccess?.();
            tx.oncomplete?.();
          } catch (error) {
            req.error = error;
            req.onerror?.();
            tx.onerror?.();
          }
        });
        return req;
      }
      return tx;
    }
  };
  return {
    seed(value) { data.set(value.id, structuredClone(value)); },
    open() {
      const req = {};
      queueMicrotask(() => {
        req.result = db;
        req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    }
  };
}

test("stores extracted text in IndexedDB and retrieves it after recreating the store", async () => {
  let now = 1000;
  const idb = fakeIndexedDB();
  const first = createDocumentStore({ indexedDB: idb, now: () => now });
  await first.save({ id: "sw-pdf-1", name: "Biology.pdf", text: ["[Page 1]", "Cell membrane", "[Page 2]", "Nucleus", "[Page 3]", "Mitochondria"].join("\\n"), pages: [{ pageNumber: 1, text: "Cell membrane" }, { pageNumber: 2, text: "Nucleus" }, { pageNumber: 3, text: "Mitochondria" }], pageCount: 3, pagesExtracted: 3 });
  now = 2000;
  const next = createDocumentStore({ indexedDB: idb, now: () => now });
  const item = await next.get("sw-pdf-1");
  assert.match(item.text, /Cell membrane/);
  assert.equal(item.pageCount, 3);
  assert.equal(item.chunkCount, 3);
  assert.equal((await next.getChunks("sw-pdf-1"))[1].pageStart, 2);
  assert.equal(item.createdAt, 1000);
  assert.equal(item.updatedAt, 1000);
});

test("upgrades legacy saved text into page-referenced chunks on first read", async () => {
  const idb = fakeIndexedDB();
  idb.seed({
    id: "sw-legacy",
    name: "Legacy.pdf",
    text: ["[Page 1]", "Legacy biology text", "[Page 4]", "Legacy physics text"].join("\\n"),
    pageCount: 4,
    pagesExtracted: 2,
    complete: false,
    createdAt: 100,
    updatedAt: 200
  });
  const store = createDocumentStore({ indexedDB: idb });
  const saved = await store.get("sw-legacy");
  assert.equal(saved.schemaVersion, 2);
  assert.equal(saved.chunkCount, 2);
  assert.deepEqual(saved.chunks.map(chunk => chunk.pageStart), [1, 4]);
  assert.deepEqual((await store.getChunks("sw-legacy")).map(chunk => chunk.pageNumbers), [[1], [4]]);
});

test("lists metadata without loading extracted text and sorts newest first", async () => {
  let now = 1000;
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => now });
  await store.save({ id: "sw-a", name: "A.pdf", text: "large text" });
  now = 2000;
  await store.save({ id: "sw-b", name: "B.pdf", text: "other text" });
  const rows = await store.list();
  assert.deepEqual(rows.map(item => item.id), ["sw-b", "sw-a"]);
  assert.equal("text" in rows[0], false);
  assert.equal(Object.isFrozen(rows), true);
});

test("updates existing documents without changing their original creation time", async () => {
  let now = 100;
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => now });
  await store.save({ id: "sw-x", name: "First.pdf", text: "old" });
  now = 200;
  await store.save({ id: "sw-x", name: "Updated.pdf", text: "new" });
  const item = await store.get("sw-x");
  assert.equal(item.name, "Updated.pdf");
  assert.equal(item.text, "new");
  assert.equal(item.createdAt, 100);
  assert.equal(item.updatedAt, 200);
});

test("removes and clears saved text", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  await store.save({ id: "sw-x", name: "X.pdf", text: "private extracted text" });
  assert.equal(await store.remove("sw-x"), true);
  assert.equal(await store.get("sw-x"), null);
  assert.equal(await store.remove("missing"), false);
  await store.save({ id: "sw-y", name: "Y.pdf", text: "more text" });
  assert.equal(await store.clear(), true);
  assert.equal((await store.list()).length, 0);
});

test("rejects arbitrary user content and enforces file, text and page limits", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  await assert.rejects(store.save({ id: "sw-x", name: "X.pdf", text: "text", prompt: "do not store" }), /Only document id/);
  await assert.rejects(store.save({ id: "sw-x", name: "X.pdf", text: "x".repeat(5 * 1024 * 1024 + 1) }), /5 MB local limit/);
  await assert.rejects(store.save({ id: "sw-x", name: "X.pdf", text: "x", pageCount: 100001 }), /page metadata/);
  await assert.rejects(store.save({ id: "sw-x", name: "X.pdf", text: "x", pageCount: 2, pagesExtracted: 1, complete: true }), /page metadata/);
  await assert.rejects(store.save({ id: "sw-x", name: "X.pdf", text: "x", pageCount: 500, pagesExtracted: 301, complete: false }), /page metadata/);
});

test("bounds the local document library and sanitizes display names", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), maxDocuments: 2 });
  await store.save({ id: "sw-a", name: "A/unsafe.pdf", text: "a" });
  await store.save({ id: "sw-b", name: "B.pdf", text: "b" });
  assert.equal((await store.get("sw-a")).name, "A-unsafe.pdf");
  await assert.rejects(store.save({ id: "sw-c", name: "C.pdf", text: "c" }), /library is full/);
});

test("reports IndexedDB availability without throwing", async () => {
  const store = createDocumentStore({ indexedDB: null });
  assert.deepEqual(await store.health(), { available: false, count: 0, maxDocuments: 25 });
  await assert.rejects(store.list(), /IndexedDB is unavailable/);
});
