import test from "node:test";
import assert from "node:assert/strict";
import {
  createDocumentCitation,
  formatDocumentCitations,
  appendDocumentCitations
} from "../src/study/document-citations.js";

test("formats a single-page citation with its source document", () => {
  const citation = createDocumentCitation(
    { documentId: "doc-1", pageNumbers: [4], chunkIndex: 2 },
    { id: "doc-1", name: "Biology.pdf" }
  );
  assert.equal(citation.label, "[Biology.pdf, p. 4]");
  assert.deepEqual(citation.chunkIndices, [2]);
});

test("formats contiguous and non-contiguous page ranges accurately", () => {
  const doc = { id: "doc", name: "Notes.pdf" };
  assert.equal(createDocumentCitation({ documentId: "doc", pageNumbers: [2, 3, 4] }, doc).label, "[Notes.pdf, pp. 2–4]");
  assert.equal(createDocumentCitation({ documentId: "doc", pageNumbers: [2, 5] }, doc).label, "[Notes.pdf, pp. 2, 5]");
});

test("deduplicates multiple chunks from the same source page and retains chunk indices", () => {
  const chunks = [
    { documentId: "a", pageNumbers: [1], chunkIndex: 0 },
    { documentId: "a", pageNumbers: [1], chunkIndex: 1 },
    { documentId: "b", pageNumbers: [7], chunkIndex: 0 }
  ];
  const docs = new Map([["a", { id: "a", name: "A.pdf" }], ["b", { id: "b", name: "B.pdf" }]]);
  const result = formatDocumentCitations(chunks, docs);
  assert.deepEqual(result.map(item => item.label), ["[A.pdf, p. 1]", "[B.pdf, p. 7]"]);
  assert.deepEqual(result[0].chunkIndices, [0, 1]);
});

test("rejects mismatched source records and missing or invalid page references", () => {
  assert.equal(createDocumentCitation({ documentId: "a", pageNumbers: [2] }, { id: "b", name: "Wrong.pdf" }), null);
  assert.equal(createDocumentCitation({ documentId: "a", pageNumbers: [0, -1] }, { id: "a", name: "A.pdf" }), null);
  assert.deepEqual(formatDocumentCitations([{ documentId: "missing", pageNumbers: [2] }], {}), []);
});

test("sanitizes source names before producing visible labels", () => {
  const citation = createDocumentCitation(
    { documentId: "doc", pageNumbers: [3] },
    { id: "doc", name: "Biology]\n[.pdf" }
  );
  assert.ok(!citation.sourceName.includes("\n"));
  assert.ok(!citation.label.includes("]\n["));
  assert.equal(citation.label, "[Biology .pdf, p. 3]");
});

test("appends grounded citations without inventing references", () => {
  const citation = createDocumentCitation({ documentId: "doc", pageNumbers: [1] }, { id: "doc", name: "Bio.pdf" });
  assert.equal(appendDocumentCitations("Mitochondria produce ATP.", [citation]).text, "Mitochondria produce ATP. [Bio.pdf, p. 1]");
  assert.equal(appendDocumentCitations("Answer", []).text, "Answer");
});

test("rejects malformed citation collections", () => {
  assert.throws(() => formatDocumentCitations(null, {}), /array/);
  assert.throws(() => appendDocumentCitations("Answer", null), /array/);
});
