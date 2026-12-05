import test from "node:test";
import assert from "node:assert/strict";
import { chunkPdfPages } from "../src/study/pdf-chunker.js";

test("creates stable chunks with exact page references", () => {
  const chunks = chunkPdfPages([
    { pageNumber: 2, text: "Biology text on page two." },
    { pageNumber: 3, text: "Physics text on page three." }
  ], { documentId: "pdf-1", maxChars: 200 });
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].id, "pdf-1-chunk-0");
  assert.equal(chunks[0].pageStart, 2);
  assert.equal(chunks[0].pageEnd, 2);
  assert.deepEqual(chunks[1].pageNumbers, [3]);
  assert.equal(Object.isFrozen(chunks), true);
  assert.equal(Object.isFrozen(chunks[0]), true);
});

test("splits long pages into bounded chunks without losing or duplicating characters", () => {
  const source = Array.from({ length: 900 }, (_, index) => "word" + index).join(" ");
  const chunks = chunkPdfPages([{ pageNumber: 7, text: source }], { documentId: "long", maxChars: 300 });
  assert.ok(chunks.length > 2);
  assert.ok(chunks.every(chunk => chunk.text.length <= 300));
  assert.ok(chunks.every(chunk => chunk.pageStart === 7 && chunk.pageEnd === 7));
  assert.equal(chunks.map(chunk => chunk.text).join(""), source);
  assert.equal(chunks[0].charStart, 0);
  assert.equal(chunks.at(-1).charEnd, source.length);
});

test("keeps page boundaries separate", () => {
  const chunks = chunkPdfPages([
    { pageNumber: 1, text: "A".repeat(250) },
    { pageNumber: 2, text: "B".repeat(250) }
  ], { documentId: "book", maxChars: 200 });
  assert.ok(chunks.some(chunk => chunk.pageStart === 1));
  assert.ok(chunks.some(chunk => chunk.pageStart === 2));
  assert.ok(chunks.every(chunk => chunk.pageStart === chunk.pageEnd));
});

test("skips empty page text and handles an empty document", () => {
  assert.deepEqual(chunkPdfPages([
    { pageNumber: 1, text: " " },
    { pageNumber: 2, text: "" },
    { pageNumber: 3, text: "Valid" }
  ], { documentId: "x" }).map(chunk => chunk.pageStart), [3]);
  assert.deepEqual(chunkPdfPages([], { documentId: "x" }), []);
});

test("rejects invalid page numbers, duplicate pages and invalid document ids", () => {
  assert.throws(() => chunkPdfPages("not pages", { documentId: "x" }), /array/);
  assert.throws(() => chunkPdfPages([], { documentId: "../x" }), /document id/);
  assert.throws(() => chunkPdfPages([{ pageNumber: 0, text: "x" }], { documentId: "x" }), /page number/);
  assert.throws(() => chunkPdfPages([{ pageNumber: 1, text: "x" }, { pageNumber: 1, text: "y" }], { documentId: "x" }), /page number/);
});

test("clamps chunk size and preserves exact source slices", () => {
  const source = "A".repeat(5000);
  const chunks = chunkPdfPages([{ pageNumber: 1, text: source }], { documentId: "x", maxChars: 100000 });
  assert.ok(chunks.every(chunk => chunk.text.length <= MAX_CHARS_FOR_TEST));
  assert.equal(chunks.map(chunk => chunk.text).join(""), source);
});
const MAX_CHARS_FOR_TEST = 4000;
