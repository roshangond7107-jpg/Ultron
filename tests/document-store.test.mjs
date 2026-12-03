import test from "node:test";
import assert from "node:assert/strict";
import { createDocumentStore } from "../src/study/document-store.js";
function fakeIndexedDB(){const data=new Map();const db={objectStoreNames:{contains:name=>name==="documents"},createObjectStore(){return{};},transaction(){const tx={oncomplete:null,onerror:null,onabort:null,objectStore(){return{put:value=>request(()=>{data.set(value.id,structuredClone(value));return value.id;}),get:id=>request(()=>data.has(id)?structuredClone(data.get(id)):undefined),getAll:()=>request(()=>[...data.values()].map(value=>structuredClone(value))),delete:id=>request(()=>data.delete(id))};}};function request(operation){const req={};queueMicrotask(()=>{try{req.result=operation();req.onsuccess?.();tx.oncomplete?.();}catch(error){req.error=error;req.onerror?.();tx.onerror?.();}});return req;}return tx;}};return{seed(value){data.set(value.id,structuredClone(value));},open(){const req={};queueMicrotask(()=>{req.result=db;req.onupgradeneeded?.();req.onsuccess?.();});return req;}};}
test("stores extracted text in IndexedDB and retrieves it after recreating the store",async()=>{let now=1000;const idb=fakeIndexedDB(),a=createDocumentStore({indexedDB:idb,now:()=>now});await a.save({id:"pdf-1",name:"Biology.pdf",text:"Page one text",pageCount:3,pagesExtracted:3});now=2000;const b=createDocumentStore({indexedDB:idb,now:()=>now});const item=await b.get("pdf-1");assert.equal(item.text,"Page one text");assert.equal(item.pageCount,3);assert.equal(item.createdAt,1000);assert.equal(item.updatedAt,1000);});
test("lists metadata without loading extracted text and sorts newest first",async()=>{let now=1000;const store=createDocumentStore({indexedDB:fakeIndexedDB(),now:()=>now});await store.save({id:"a",name:"A.pdf",text:"large text"});now=2000;await store.save({id:"b",name:"B.pdf",text:"other text"});const rows=await store.list();assert.deepEqual(rows.map(x=>x.id),["b","a"]);assert.equal("text" in rows[0],false);});
test("updates an existing document while preserving its original creation time",async()=>{let now=100;const store=createDocumentStore({indexedDB:fakeIndexedDB(),now:()=>now});await store.save({id:"x",name:"First.pdf",text:"old"});now=200;await store.save({id:"x",name:"Updated.pdf",text:"new"});const item=await store.get("x");assert.equal(item.name,"Updated.pdf");assert.equal(item.text,"new");assert.equal(item.createdAt,100);assert.equal(item.updatedAt,200);});
test("removes saved text and reports missing records",async()=>{const store=createDocumentStore({indexedDB:fakeIndexedDB()});await store.save({id:"x",name:"X.pdf",text:"private extracted text"});assert.equal(await store.remove("x"),true);assert.equal(await store.get("x"),null);assert.equal(await store.remove("missing"),false);});
test("validates records and fails clearly when IndexedDB is unavailable",async()=>{const store=createDocumentStore({indexedDB:null});await assert.rejects(()=>store.save({id:"",name:"",text:""}),/id, name and extracted text/);await assert.rejects(()=>store.list(),/IndexedDB is unavailable/);});

test("persists page-referenced chunks beside the extracted text", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => 500 });
  const pages = [
    { pageNumber: 4, text: "Cell structure and function." },
    { pageNumber: 5, text: "Mitochondria produce ATP." }
  ];
  const saved = await store.save({
    id: "study-pdf", name: "Biology.pdf", text: "[Page 4] ...",
    pages, pageCount: 5, pagesExtracted: 2
  });
  assert.equal(saved.chunkCount, 2);
  const chunks = await store.getChunks("study-pdf");
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].pageStart, 4);
  assert.equal(chunks[1].pageStart, 5);
  assert.deepEqual(chunks[0].pageNumbers, [4]);
  assert.equal((await store.list())[0].chunkCount, 2);
});

test("migrates older extracted text records into page-referenced chunks on read", async () => {
  const idb = fakeIndexedDB();
  idb.seed({
    id: "legacy-pdf", name: "Legacy.pdf",
    text: "\n[Page 3]\nFirst page text.\n[Page 4]\nSecond page text.",
    pageCount: 4, pagesExtracted: 2, complete: true, createdAt: 10, updatedAt: 20
  });
  const store = createDocumentStore({ indexedDB: idb });
  const chunks = await store.getChunks("legacy-pdf");
  assert.deepEqual(chunks.map(item => item.pageStart), [3, 4]);
  assert.equal((await store.get("legacy-pdf")).schemaVersion, 3);
});

test("stores and updates a sync-ready reading position with revision metadata", async () => {
  let now = 100;
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => now });
  await store.save({ id: "reader", name: "Reader.pdf", text: "text", pageCount: 8 });
  const first = await store.setReadingPosition("reader", 3);
  now = 200;
  const second = await store.setReadingPosition("reader", 5);
  assert.deepEqual(first, { page: 3, updatedAt: 100, revision: 1, syncState: "local" });
  assert.deepEqual(second, { page: 5, updatedAt: 200, revision: 2, syncState: "local" });
  assert.equal((await store.getReadingPosition("reader")).page, 5);
});

test("validates reading positions against the saved document page count", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  await store.save({ id: "reader", name: "Reader.pdf", text: "text", pageCount: 4 });
  await assert.rejects(() => store.setReadingPosition("reader", 0), /between 1/);
  await assert.rejects(() => store.setReadingPosition("reader", 5), /between 1/);
  await assert.rejects(() => store.setReadingPosition("missing", 1), /not found/);
});

test("bookmarks have stable IDs, page metadata and update revisions", async () => {
  let now = 300;
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => now });
  await store.save({ id: "reader", name: "Reader.pdf", text: "text", pageCount: 6 });
  const bookmark = await store.addBookmark("reader", 4, "Important definition");
  assert.equal(bookmark.page, 4);
  assert.equal(bookmark.revision, 1);
  assert.equal(bookmark.syncState, "local");
  assert.equal((await store.getBookmarks("reader"))[0].label, "Important definition");
  now = 400;
  assert.equal(await store.removeBookmark("reader", bookmark.id), true);
  assert.equal((await store.getBookmarks("reader")).length, 0);
  const tombstone = (await store.getBookmarks("reader", { includeDeleted: true }))[0];
  assert.equal(tombstone.deletedAt, 400);
  assert.equal(tombstone.revision, 2);
  assert.equal(await store.removeBookmark("reader", bookmark.id), false);
});

test("re-extraction preserves reading position and bookmarks", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  await store.save({ id: "reader", name: "Reader.pdf", text: "old text", pageCount: 5 });
  await store.setReadingPosition("reader", 2);
  await store.addBookmark("reader", 3, "Revision point");
  await store.save({ id: "reader", name: "Reader.pdf", text: "new text", pageCount: 5, pages: [{ pageNumber: 1, text: "new page text" }] });
  const record = await store.get("reader");
  assert.equal(record.text, "new text");
  assert.equal(record.readingPosition.page, 2);
  assert.equal((await store.getBookmarks("reader")).length, 1);
  assert.equal((await store.getChunks("reader"))[0].pageStart, 1);
});

test("creates a local sync-ready document record before extraction", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  const record = await store.ensure({ id: "pending", name: "Pending.pdf" });
  assert.equal(record.schemaVersion, 3);
  assert.equal(record.complete, false);
  assert.equal(record.pageCount, 0);
  assert.deepEqual(await store.getBookmarks("pending"), []);
});

test("reading position and bookmark records survive document re-extraction", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => 700 });
  await store.ensure({ id: "sync", name: "Sync.pdf", pageCount: 9 });
  await store.setReadingPosition("sync", 6);
  await store.addBookmark("sync", 8, "Exam revision");
  await store.save({ id: "sync", name: "Sync.pdf", text: "extracted again", pageCount: 9, pagesExtracted: 9, pages: [{ pageNumber: 1, text: "Updated text" }] });
  const record = await store.get("sync");
  assert.equal(record.readingPosition.page, 6);
  assert.equal((await store.getBookmarks("sync"))[0].label, "Exam revision");
  assert.equal(record.schemaVersion, 3);
});

test("persists structured spreadsheet tables and returns independent row copies", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  const tables = [{ sheetName: "Budget", rows: [["Month", "Spend"], ["Jan", "120"]], rowCount: 2, columnCount: 2 }];
  await store.save({ id: "sheet-1", name: "Budget.xlsx", fileType: "xlsx", text: "Budget table", tables, pageCount: 0, pagesExtracted: 0 });
  const loaded = await store.getTables("sheet-1");
  assert.deepEqual(loaded, tables);
  loaded[0].rows[0][0] = "Changed";
  assert.equal((await store.getTables("sheet-1"))[0].rows[0][0], "Month");
  assert.equal((await store.list())[0].tableCount, 1);
  assert.equal((await store.get("sheet-1")).fileType, "xlsx");
});

test("stores plain text and Markdown metadata without converting the content", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  await store.save({ id: "notes-md", name: "Notes.md", fileType: "md", text: "# Heading\n<script>not executed</script>", pageCount: 0, pagesExtracted: 0 });
  const record = await store.get("notes-md");
  assert.equal(record.fileType, "md");
  assert.equal(record.characterCount, record.text.length);
  assert.ok(record.text.includes("<script>not executed</script>"));
});

test("appends OCR text to a PDF as a page-referenced chunk and preserves bookmarks", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => 900 });
  await store.save({ id: "scanned", name: "Scanned.pdf", fileType: "pdf", text: "Existing text", pageCount: 4, pagesExtracted: 1, pages: [{ pageNumber: 1, text: "Existing page text" }] });
  await store.addBookmark("scanned", 3, "Review later");
  const result = await store.appendOcrPage("scanned", 2, "Recognized Hindi and English text", 87.5);
  assert.equal(result.pageNumber, 2);
  assert.equal(result.confidence, 87.5);
  const record = await store.get("scanned");
  assert.ok(record.text.includes("[OCR Page 2]"));
  assert.ok(record.text.includes("Recognized Hindi and English text"));
  assert.equal((await store.getChunks("scanned")).some(item => item.pageStart === 2 && item.sourceType === "ocr"), true);
  assert.equal((await store.getOcrPages("scanned"))[0].confidence, 87.5);
  assert.equal((await store.getBookmarks("scanned"))[0].page, 3);
});

test("rejects OCR page updates for missing PDFs, invalid pages and empty recognition", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB() });
  await store.save({ id: "pdf", name: "Scan.pdf", fileType: "pdf", text: "", pageCount: 2 });
  await assert.rejects(() => store.appendOcrPage("missing", 1, "text"), /not found/);
  await assert.rejects(() => store.appendOcrPage("pdf", 3, "text"), /between 1/);
  await assert.rejects(() => store.appendOcrPage("pdf", 1, "  "), /readable text/);
});

test("stores OCR quality metrics with image and page-level recognition records", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => 1200 });
  const quality = { score: 88, label: "High", characterCount: 24, wordCount: 4, warnings: [] };
  await store.save({ id: "ocr-image", name: "Image OCR", fileType: "ocr-image", text: "Recognized image text", ocrQuality: quality });
  assert.equal((await store.get("ocr-image")).ocrQuality.score, 88);
  await store.save({ id: "ocr-pdf", name: "Scan.pdf", fileType: "pdf", text: "", pageCount: 2 });
  await store.appendOcrPage("ocr-pdf", 1, "Recognized page text", 88, quality);
  assert.equal((await store.get("ocr-pdf")).ocrQuality.label, "High");
  assert.equal((await store.getOcrPages("ocr-pdf"))[0].quality.characterCount, 24);
});
