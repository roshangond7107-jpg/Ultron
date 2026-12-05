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

test("extracts all pages in bounded batches and reports progress", async () => {
  const pdf = fakePdf(12), progress = [], yields = [];
  const result = await extractPdfTextInChunks(pdf, {
    batchSize: 3,
    onProgress: value => progress.push(value),
    yieldControl: async () => yields.push(true)
  });
  assert.equal(result.pagesExtracted, 12);
  assert.equal(result.cancelled, false);
  assert.equal(result.truncated, false);
  assert.deepEqual(pdf.calls, Array.from({ length: 12 }, (_, i) => i + 1));
  assert.equal(progress.length, 4);
  assert.equal(progress.at(-1).percent, 100);
  assert.equal(yields.length, 3);
  assert.match(result.text, /\[Page 12\]/);
  assert.deepEqual(result.pages.map(page => page.pageNumber), Array.from({ length: 12 }, (_, index) => index + 1));
  assert.equal(result.pages[0].text, "Text 1 continued");
});

test("supports documents larger than the former 500-page ceiling", async () => {
  const pdf = fakePdf(650);
  let updates = 0;
  const result = await extractPdfTextInChunks(pdf, {
    batchSize: 10,
    maxPages: 700,
    onProgress: () => updates++,
    yieldControl: async () => {}
  });
  assert.equal(result.pagesExtracted, 650);
  assert.equal(pdf.calls.length, 650);
  assert.equal(updates, 65);
  assert.equal(result.pageLimitReached, false);
});

test("cancels between pages and returns usable partial text", async () => {
  const pdf = fakePdf(20);
  let cancelled = false;
  const result = await extractPdfTextInChunks(pdf, {
    batchSize: 4,
    shouldCancel: () => cancelled,
    onProgress: progress => { if (progress.pagesExtracted >= 4) cancelled = true; },
    yieldControl: async () => {}
  });
  assert.equal(result.cancelled, true);
  assert.equal(result.pagesExtracted, 4);
  assert.match(result.text, /Page 4/);
  assert.equal(pdf.calls.length, 4);
});

test("caps page count and extracted text independently", async () => {
  const pdf = fakePdf(650);
  const pageLimited = await extractPdfTextInChunks(pdf, { maxPages: 10, yieldControl: async () => {} });
  assert.equal(pageLimited.pagesExtracted, 10);
  assert.equal(pageLimited.pageLimitReached, true);

  const textPdf = {
    numPages: 4,
    getPage: async number => ({ getTextContent: async () => ({ items: [{ str: "12345" }] }) })
  };
  const textLimited = await extractPdfTextInChunks(textPdf, { batchSize: 2, maxTextChars: 7, yieldControl: async () => {} });
  assert.equal(textLimited.textChars, 7);
  assert.equal(textLimited.truncated, true);
  assert.equal(textLimited.pagesExtracted, 2);
});

test("preserves page boundaries and identifies pages with no selectable text", async () => {
  const pdf = { numPages: 1, getPage: async () => ({ getTextContent: async () => ({ items: [] }) }) };
  const result = await extractPdfTextInChunks(pdf);
  assert.equal(result.text, "\n[Page 1]\n");
  assert.equal(result.textChars, 0);
  assert.equal(result.pagesExtracted, 1);
});

test("validates documents and callback contracts", async () => {
  await assert.rejects(() => extractPdfTextInChunks({ numPages: 0 }), /no readable pages/);
  await assert.rejects(() => extractPdfTextInChunks({ numPages: 1 }), /no readable pages/);
  await assert.rejects(() => extractPdfTextInChunks(fakePdf(1), { onProgress: null }), /callbacks must be functions/);
});

test("a throwing cancellation callback fails safe by stopping extraction", async () => {
  const pdf = fakePdf(3);
  const result = await extractPdfTextInChunks(pdf, { shouldCancel: () => { throw new Error("cancel check"); } });
  assert.equal(result.cancelled, true);
  assert.equal(result.pagesExtracted, 0);
});
