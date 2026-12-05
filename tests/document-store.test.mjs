import test from "node:test";
import assert from "node:assert/strict";
import { createDocumentStore } from "../src/study/document-store.js";

function fakeIndexedDB(initial = []) {
  const data = new Map(initial.map(record => [record.id, structuredClone(record)]));
  const db = {
    objectStoreNames: { contains: name => name === "documents" },
    createObjectStore() { return {}; },
    transaction() {
      const tx = {
        oncomplete: null,
        onerror: null,
        onabort: null,
        objectStore() {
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
          return {
            put: value => request(() => { data.set(value.id, structuredClone(value)); return value.id; }),
            get: id => request(() => data.has(id) ? structuredClone(data.get(id)) : undefined),
            getAll: () => request(() => [...data.values()].map(value => structuredClone(value))),
            delete: id => request(() => data.delete(id)),
            clear: () => request(() => data.clear())
          };
        }
      };
      return tx;
    }
  };
  return {
    open() {
      const req = {};
      queueMicrotask(() => {
        req.result = db;
        req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
    seed(record) { data.set(record.id, structuredClone(record)); },
    raw(id) { return data.has(id) ? structuredClone(data.get(id)) : null; }
  };
}

const pages = [
  { pageNumber: 1, text: "Biology text on page one." },
  { pageNumber: 2, text: "Physics text on page two." }
];
const formatted = "[Page 1]\nBiology text on page one.\n[Page 2]\nPhysics text on page two.";

test("stores page records and derives readable text plus stable page-linked chunks", async () => {
  let now = 1000;
  const idb = fakeIndexedDB();
  const first = createDocumentStore({ indexedDB: idb, now: () => now });
  await first.save({ id: "sw-pdf-1", name: "Biology.pdf", text: formatted, pages, pageCount: 2, pagesExtracted: 2, complete: true });
  now = 2000;
  const next = createDocumentStore({ indexedDB: idb, now: () => now });
  const item = await next.get("sw-pdf-1");
  assert.equal(item.text, formatted);
  assert.deepEqual(item.pages, pages);
  assert.equal(item.pageCount, 2);
  assert.equal(item.createdAt, 1000);
  assert.equal(item.updatedAt, 1000);
  assert.equal(item.schemaVersion, 3);
  assert.equal(idb.raw("sw-pdf-1").text, undefined, "full text must be derived from stored pages, not duplicated");
  const chunks = await next.getChunks("sw-pdf-1", { maxChars: 200 });
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].pageStart, 1);
  assert.equal(chunks[1].pageStart, 2);
  assert.equal(chunks[0].documentId, "sw-pdf-1");
});

test("lists metadata only without loading page text", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  await store.save({ id: "sw-a", name: "A.pdf", pages, pageCount: 2, pagesExtracted: 2, complete: true });
  const rows = await store.list();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].chunkCount, 2);
  assert.equal("text" in rows[0], false);
  assert.equal("pages" in rows[0], false);
  assert.equal(Object.isFrozen(rows), true);
});

test("updates existing documents without changing their original creation time", async () => {
  let now = 100;
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => now });
  await store.save({ id: "sw-x", name: "First.pdf", pages: [{ pageNumber: 1, text: "old" }], pageCount: 1, pagesExtracted: 1, complete: true });
  now = 200;
  await store.save({ id: "sw-x", name: "Updated.pdf", pages: [{ pageNumber: 1, text: "new" }], pageCount: 1, pagesExtracted: 1, complete: true });
  const item = await store.get("sw-x");
  assert.equal(item.name, "Updated.pdf");
  assert.equal(item.text, "[Page 1]\nnew");
  assert.equal(item.createdAt, 100);
  assert.equal(item.updatedAt, 200);
});

test("migrates version-one text-only records to page records on first read", async () => {
  const legacy = {
    id: "sw-legacy",
    name: "Legacy.pdf",
    text: "[Page 1]\nLegacy first page\n[Page 2]\nLegacy second page",
    pageCount: 2,
    pagesExtracted: 2,
    complete: true,
    createdAt: 10,
    updatedAt: 20
  };
  const idb = fakeIndexedDB([legacy]);
  const store = createDocumentStore({ indexedDB: idb, now: () => 30 });
  const migrated = await store.get("sw-legacy");
  assert.equal(migrated.schemaVersion, 3);
  assert.equal(migrated.pages.length, 2);
  assert.equal(migrated.text, legacy.text);
  assert.equal(idb.raw("sw-legacy").text, undefined);
  assert.equal((await store.getChunks("sw-legacy")).length, 2);
});

test("stores partial extraction from PDFs with more than 300 source pages", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  const extracted = Array.from({ length: 300 }, (_, index) => ({ pageNumber: index + 1, text: "Page " + (index + 1) }));
  await store.save({
    id: "sw-large-pdf",
    name: "Large.pdf",
    pages: extracted,
    pageCount: 500,
    pagesExtracted: 300,
    complete: false
  });
  const item = await store.get("sw-large-pdf");
  assert.equal(item.pageCount, 500);
  assert.equal(item.pagesExtracted, 300);
  assert.equal(item.complete, false);
  assert.equal(item.chunkCount, 300);
});

test("removes and clears saved page text", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  await store.save({ id: "sw-x", name: "X.pdf", pages, pageCount: 2, pagesExtracted: 2, complete: true });
  assert.equal(await store.remove("sw-x"), true);
  assert.equal(await store.get("sw-x"), null);
  assert.equal(await store.remove("missing"), false);
  await store.save({ id: "sw-y", name: "Y.pdf", pages, pageCount: 2, pagesExtracted: 2, complete: true });
  assert.equal(await store.clear(), true);
  assert.equal((await store.list()).length, 0);
});

test("rejects arbitrary user content and enforces text, page and completeness limits", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  await assert.rejects(store.save({ id: "sw-x", name: "X.pdf", pages, prompt: "do not store" }), /Only document id/);
  await assert.rejects(store.save({ id: "sw-x", name: "X.pdf", pages: [{ pageNumber: 1, text: "x".repeat(5 * 1024 * 1024 + 1) }] }), /5 MB local limit/);
  await assert.rejects(store.save({ id: "sw-x", name: "X.pdf", pages, pageCount: 100001, pagesExtracted: 2, complete: false }), /page metadata/);
  await assert.rejects(store.save({ id: "sw-x", name: "X.pdf", pages, pageCount: 2, pagesExtracted: 1, complete: true }), /page metadata/);
  await assert.rejects(store.save({ id: "sw-x", name: "X.pdf", pages: [{ pageNumber: 1, text: "x", prompt: "secret" }] }), /only its page number and text/);
  await assert.rejects(store.save({ id: "sw-x", name: "X.pdf", pages, text: "different text" }), /must match/);
});

test("bounds the local document library and sanitizes display names", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), maxDocuments: 2 });
  await store.save({ id: "sw-a", name: "A/unsafe.pdf", pages: [{ pageNumber: 1, text: "a" }] });
  await store.save({ id: "sw-b", name: "B.pdf", pages: [{ pageNumber: 1, text: "b" }] });
  assert.equal((await store.get("sw-a")).name, "A-unsafe.pdf");
  await assert.rejects(store.save({ id: "sw-c", name: "C.pdf", pages: [{ pageNumber: 1, text: "c" }] }), /library is full/);
});

test("creates a local document shell before text extraction", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  const record = await store.ensure({ id: "sw-pending", name: "Pending.pdf", pageCount: 9 });
  assert.equal(record.schemaVersion, 3);
  assert.equal(record.complete, false);
  assert.equal(record.pageCount, 9);
  assert.equal(record.pagesExtracted, 0);
  assert.equal(record.bookmarkCount, 0);
  assert.deepEqual(await store.getBookmarks("sw-pending"), []);
});

test("stores reading positions with monotonically increasing local revisions", async () => {
  let now = 100;
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => now });
  await store.ensure({ id: "sw-reader", name: "Reader.pdf", pageCount: 8 });
  const first = await store.setReadingPosition("sw-reader", 3);
  now = 200;
  const second = await store.setReadingPosition("sw-reader", 5);
  assert.deepEqual(first, { page: 3, updatedAt: 100, revision: 1, syncState: "local" });
  assert.deepEqual(second, { page: 5, updatedAt: 200, revision: 2, syncState: "local" });
  assert.equal((await store.getReadingPosition("sw-reader")).page, 5);
  assert.equal((await store.list())[0].readingPosition.page, 5);
});

test("validates reading positions against the known page count", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  await store.ensure({ id: "sw-reader", name: "Reader.pdf", pageCount: 4 });
  await assert.rejects(() => store.setReadingPosition("sw-reader", 0), /between 1/);
  await assert.rejects(() => store.setReadingPosition("sw-reader", 5), /between 1/);
  await assert.rejects(() => store.setReadingPosition("missing", 1), /not found/);
});

test("adds bookmarks with stable IDs and tombstones deletions", async () => {
  let now = 300;
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => now });
  await store.ensure({ id: "sw-reader", name: "Reader.pdf", pageCount: 6 });
  const bookmark = await store.addBookmark("sw-reader", 4, "Important\n definition");
  assert.equal(bookmark.page, 4);
  assert.equal(bookmark.label, "Important definition");
  assert.equal(bookmark.revision, 1);
  assert.equal(bookmark.syncState, "local");
  assert.equal((await store.getBookmarks("sw-reader"))[0].label, "Important definition");
  now = 400;
  assert.equal(await store.removeBookmark("sw-reader", bookmark.id), true);
  assert.equal((await store.getBookmarks("sw-reader")).length, 0);
  const tombstone = (await store.getBookmarks("sw-reader", { includeDeleted: true }))[0];
  assert.equal(tombstone.deletedAt, 400);
  assert.equal(tombstone.revision, 2);
  assert.equal(await store.removeBookmark("sw-reader", bookmark.id), false);
});

test("re-extraction preserves reading position and bookmarks", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  await store.save({ id: "sw-reader", name: "Reader.pdf", pages: [{ pageNumber: 1, text: "Old page" }], pageCount: 5, pagesExtracted: 1, complete: false });
  await store.setReadingPosition("sw-reader", 2);
  await store.addBookmark("sw-reader", 3, "Revision point");
  await store.save({ id: "sw-reader", name: "Reader.pdf", pages: [{ pageNumber: 1, text: "Updated page" }], pageCount: 5, pagesExtracted: 1, complete: false });
  const record = await store.get("sw-reader");
  assert.equal(record.text, "[Page 1]\nUpdated page");
  assert.equal(record.readingPosition.page, 2);
  assert.equal((await store.getBookmarks("sw-reader")).length, 1);
  assert.equal((await store.getChunks("sw-reader"))[0].pageStart, 1);
});

test("reports IndexedDB availability without throwing", async () => {
  const store = createDocumentStore({ indexedDB: null });
  assert.deepEqual(await store.health(), { available: false, count: 0, maxDocuments: 25 });
  await assert.rejects(store.list(), /IndexedDB is unavailable/);
});

test("stores Office file types without changing the PDF page-based record shape", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  const saved = await store.save({
    id: "docx-chemistry", name: "Chemistry.docx", fileType: "docx",
    pages: [{ pageNumber: 1, text: "Organic chemistry basics" }],
    pageCount: 1, pagesExtracted: 1, complete: true
  });
  assert.equal(saved.fileType, "docx");
  assert.equal((await store.get("docx-chemistry")).fileType, "docx");
  assert.equal((await store.list()).find(item => item.fileType === "docx").fileType, "docx");
  const presentation = await store.save({
    id: "pptx-lecture", name: "Lecture.pptx", fileType: "pptx",
    pages: [{ pageNumber: 2, text: "Slide two" }, { pageNumber: 10, text: "Slide ten" }],
    pageCount: 10, pagesExtracted: 2, complete: true
  });
  assert.equal(presentation.complete, true, "missing slide numbers do not imply incomplete extraction");
  assert.equal((await store.get("pptx-lecture")).pages[1].pageNumber, 10);
  await assert.rejects(store.save({
    id: "unknown-format", name: "Unknown.bin", fileType: "exe",
    pages: [{ pageNumber: 1, text: "x" }]
  }), /file type is not supported/);
});
