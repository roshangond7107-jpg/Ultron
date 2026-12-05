import test from "node:test";
import assert from "node:assert/strict";
import { chunkPdfPages } from "../src/study/pdf-chunker.js";

test("keeps exact source page references and stable document-scoped chunk IDs", () => {
  const chunks = chunkPdfPages([
    { pageNumber: 2, text: "Biology text on page two." },
    { pageNumber: 5, text: "Physics text on page five." }
  ], { documentId: "pdf-1", maxChars: 200 });
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].pageStart, 2);
  assert.equal(chunks[0].pageEnd, 2);
  assert.deepEqual(chunks[1].pageNumbers, [5]);
  assert.equal(chunks[0].id, "pdf-1-chunk-0");
});

test("splits long pages into bounded overlapping chunks", () => {
  const source = Array.from({ length: 900 }, (_, index) => "word" + index).join(" ");
  const chunks = chunkPdfPages([{ pageNumber: 7, text: source }], { documentId: "long", maxChars: 300, overlap: 40 });
  assert.ok(chunks.length > 2);
  assert.ok(chunks.every(chunk => chunk.text.length <= 300));
  assert.ok(chunks.every(chunk => chunk.pageStart === 7 && chunk.pageEnd === 7));
  assert.ok(chunks[1].charStart < chunks[0].charEnd);
});

test("never merges adjacent pages into one citation range", () => {
  const chunks = chunkPdfPages([
    { pageNumber: 1, text: "A".repeat(250) },
    { pageNumber: 2, text: "B".repeat(250) }
  ], { documentId: "book", maxChars: 200, overlap: 20 });
  assert.ok(chunks.some(chunk => chunk.pageStart === 1));
  assert.ok(chunks.some(chunk => chunk.pageStart === 2));
  assert.ok(chunks.every(chunk => chunk.pageStart === chunk.pageEnd));
});

test("ignores blank, duplicate and invalid pages", () => {
  const chunks = chunkPdfPages([
    { pageNumber: 1, text: " " },
    { pageNumber: 0, text: "ignored" },
    { pageNumber: 2, text: "Valid" },
    { pageNumber: 2, text: "Duplicate page must not be merged" }
  ], { documentId: "x" });
  assert.deepEqual(chunks.map(chunk => chunk.pageStart), [2]);
  assert.deepEqual(chunkPdfPages([], { documentId: "x" }), []);
});

test("validates inputs and clamps chunk settings", () => {
  assert.throws(() => chunkPdfPages("not pages", { documentId: "x" }), /array/);
  assert.throws(() => chunkPdfPages([], { documentId: "../unsafe" }), /document id/);
  const chunks = chunkPdfPages([{ pageNumber: 1, text: "A".repeat(5000) }], {
    documentId: "x", maxChars: 100000, overlap: 100000
  });
  assert.ok(chunks.every(chunk => chunk.text.length <= 4000));
});
