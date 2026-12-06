import test from "node:test";
import assert from "node:assert/strict";
import { compareDocuments } from "../src/study/document-compare.js";

test("compares two documents section-by-section with overlap score, shared terms, and unique sections", () => {
  const docA = {
    id: "doc-a",
    name: "notes-v1.pdf",
    fileType: "pdf",
    pages: [
      { pageNumber: 1, text: "Osmosis moves water molecules across a selectively permeable membrane." },
      { pageNumber: 2, text: "Mitosis divides eukaryotic somatic chromosomes equally." }
    ]
  };
  const docB = {
    id: "doc-b",
    name: "slides-v2.pptx",
    fileType: "pptx",
    pages: [
      { pageNumber: 1, text: "Photosynthesis converts sunlight inside plant chloroplasts." },
      { pageNumber: 2, text: "Water molecules cross a permeable membrane via osmosis." }
    ]
  };

  const result = compareDocuments(docA, docB);
  assert.ok(result.overlapScore > 0 && result.overlapScore < 100);
  assert.ok(result.sharedTerms.includes("osmosis"));
  assert.ok(result.onlyInA.includes("mitosis"));
  assert.ok(result.onlyInB.includes("chloroplasts"));
  assert.equal(result.sectionMatches.length, 1);
  assert.equal(result.sectionMatches[0].labelA, "notes-v1.pdf (p. 1)");
  assert.equal(result.sectionMatches[0].labelB, "slides-v2.pptx (slide 2)");
  assert.deepEqual(result.unmatchedInA, ["p. 2"]);
  assert.deepEqual(result.unmatchedInB, ["slide 1"]);
});

test("rejects comparing the same document or empty documents", () => {
  const doc = { id: "same", name: "a.txt", text: "Sample text content." };
  assert.throws(() => compareDocuments(doc, doc), /two different documents/);
  assert.throws(() => compareDocuments({ id: "empty", name: "empty.txt", text: "   " }, doc), /no text to compare/);
});
