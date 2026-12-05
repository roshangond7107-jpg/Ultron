import test from "node:test";
import assert from "node:assert/strict";
import { createDocumentCitation, formatDocumentCitations, appendDocumentCitations } from "../src/study/document-citations.js";

test("formats a single-page source citation with stable chunk identity", () => {
  const citation = createDocumentCitation(
    { documentId: "doc-1", pageNumbers: [4], chunkIndex: 2 },
    { id: "doc-1", name: "Biology.pdf" }
  );
  assert.equal(citation.label, "[Biology.pdf, p. 4]");
  assert.equal(citation.chunkIndex, 2);
  assert.equal(citation.id, "doc-1:4:2");
});

test("formats contiguous and non-contiguous page references accurately", () => {
  const doc = { id: "doc", name: "Notes.pdf" };
  assert.equal(createDocumentCitation({ documentId: "doc", pageNumbers: [2, 3, 4] }, doc).label, "[Notes.pdf, pp. 2–4]");
  assert.equal(createDocumentCitation({ documentId: "doc", pageNumbers: [2, 5] }, doc).label, "[Notes.pdf, pp. 2, 5]");
});

test("deduplicates exact chunk citations and resolves maps or document arrays", () => {
  const chunks = [
    { documentId: "a", pageNumbers: [1], chunkIndex: 0 },
    { documentId: "a", pageNumbers: [1], chunkIndex: 0 },
    { documentId: "a", pageNumbers: [1], chunkIndex: 3 },
    { documentId: "b", pageNumbers: [7], chunkIndex: 1 }
  ];
  const docs = [{ id: "a", name: "A.pdf" }, { id: "b", name: "B.pdf" }];
  assert.deepEqual(formatDocumentCitations(chunks, docs).map(item => item.label), [
    "[A.pdf, p. 1]", "[B.pdf, p. 7]"
  ]);
});

test("does not infer missing sources or accept mismatched document IDs", () => {
  assert.equal(createDocumentCitation({ documentId: "missing", pageNumbers: [4] }, { id: "other", name: "Unknown.pdf" }), null);
  assert.equal(createDocumentCitation({ documentId: "doc", pageNumbers: [0, -1] }, { id: "doc", name: "Unknown.pdf" }), null);
  assert.deepEqual(formatDocumentCitations([{ documentId: "x", pageNumbers: [2] }], []), []);
});

test("sanitizes source names and appends only validated citation labels", () => {
  const citation = createDocumentCitation(
    { documentId: "x", pageNumbers: [3] },
    { id: "x", name: "Biology]\n.pdf" }
  );
  assert.ok(!citation.sourceName.includes("\n"));
  const result = appendDocumentCitations("Mitochondria produce ATP.", [citation, citation]);
  assert.equal(result.text, "Mitochondria produce ATP. [Biology .pdf, p. 3]");
  assert.equal(result.citations.length, 1);
  assert.equal(appendDocumentCitations("Answer", []).text, "Answer");
});

test("rejects malformed collections and ignores forged citation labels", () => {
  assert.throws(() => formatDocumentCitations(null, {}), /array/);
  assert.throws(() => appendDocumentCitations("Answer", null), /array/);
  assert.equal(appendDocumentCitations("Answer", [{ label: "[Fake.pdf, p. 99]" }]).text, "Answer");
});

test("labels Office citations by section and slide rather than PDF page", () => {
  const docx = createDocumentCitation(
    { documentId: "word", pageNumbers: [1] },
    { id: "word", name: "Notes.docx", fileType: "docx" }
  );
  const pptx = createDocumentCitation(
    { documentId: "slides", pageNumbers: [2, 3] },
    { id: "slides", name: "Lecture.pptx", fileType: "pptx" }
  );
  assert.equal(docx.label, "[Notes.docx, section 1]");
  assert.equal(pptx.label, "[Lecture.pptx, slides 2–3]");
  assert.equal(appendDocumentCitations("Overview", [pptx]).text, "Overview [Lecture.pptx, slides 2–3]");
});
