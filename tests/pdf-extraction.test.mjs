import test from "node:test";
import assert from "node:assert/strict";
import { extractPdfTextInChunks } from "../src/study/pdf-extraction.js";

function fakePdf(count) {
  const calls = [];
  return {
    numPages: count,
    calls,
    getPage: async number => {
      calls.push(number);
      return { getTextContent: async () => ({ items: [{ str: "Text " + number }, { str: "continued" }] }) };
    }
  };
}

test("extracts pages in bounded batches and reports progress", async () => {
  const pdf = fakePdf(12), progress = [], yields = [];
  const result = await extractPdfTextInChunks(pdf, {
    batchSize: 3,
    onProgress: value => progress.push(value),
    yieldControl: async () => yields.push(true)
  });
  assert.equal(result.pagesExtracted, 12);
  assert.equal(result.cancelled, false);
  assert.deepEqual(pdf.calls, Array.from({ length: 12 }, (_, i) => i + 1));
  assert.equal(progress.length, 4);
  assert.equal(progress.at(-1).percent, 100);
  assert.equal(yields.length, 3);
  assert.match(result.text, /--- PAGE 12 ---/);
});

test("supports documents above 500 pages without a hard-coded 500-page ceiling", async () => {
  const pdf = fakePdf(650);
  let updates = 0;
  const result = await extractPdfTextInChunks(pdf, {
    batchSize: 10,
    onProgress: () => updates++,
    yieldControl: async () => {}
  });
  assert.equal(result.pagesExtracted, 300);
  assert.equal(result.pageLimitReached, true);
  assert.equal(pdf.calls.length, 300);
  assert.equal(updates, 30);
});

test("cancels between pages and returns usable partial text", async () => {
  const pdf = fakePdf(20);
  let cancelled = false;
  const result = await extractPdfTextInChunks(pdf, {
    batchSize: 4,
    shouldCancel: () => cancelled,
    onProgress: value => { if (value.pagesExtracted >= 4) cancelled = true; },
    yieldControl: async () => {}
  });
  assert.equal(result.cancelled, true);
  assert.equal(result.pagesExtracted, 4);
  assert.match(result.text, /PAGE 4/);
  assert.equal(pdf.calls.length, 4);
});

test("enforces the extracted text safety limit", async () => {
  const pdf = fakePdf(10);
  const result = await extractPdfTextInChunks(pdf, { maxTextChars: 12, yieldControl: async () => {} });
  assert.equal(result.textLimitReached, true);
  assert.ok(result.text.length <= 45);
  assert.equal(result.pagesExtracted, 1);
});

test("rejects documents without a valid page count", async () => {
  await assert.rejects(
    () => extractPdfTextInChunks({ numPages: 0 }),
    /no readable pages/
  );
});
