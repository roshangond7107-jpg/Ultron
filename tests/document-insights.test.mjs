import test from "node:test";
import assert from "node:assert/strict";
import { splitSentences, summarizeDocument, explainSelection } from "../src/study/document-insights.js";

function chunk(text, page, index = 0) {
  return {
    documentId: "doc-1",
    chunkIndex: index,
    pageNumbers: [page],
    pageStart: page,
    pageEnd: page,
    text
  };
}

test("splits English, Devanagari and wrapped-line prose into sentences", () => {
  const sentences = splitSentences(
    "Water boils at 100 C. Plants need light!\nA wrapped line\ncontinues here.\n\nयह पहला वाक्य है। यह दूसरा वाक्य है।"
  );
  assert.deepEqual(sentences, [
    "Water boils at 100 C.",
    "Plants need light!",
    "A wrapped line continues here.",
    "यह पहला वाक्य है।",
    "यह दूसरा वाक्य है।"
  ]);
});

test("extractive summary returns document-order sentences with page attribution", () => {
  const chunks = [
    chunk("Photosynthesis is the process by which green plants make food using sunlight. Chlorophyll absorbs light energy. The roots absorb water and minerals from the soil.", 1, 0),
    chunk("Osmosis is the movement of water across a membrane. Plants lose water through transpiration.", 2, 1)
  ];

  const summary = summarizeDocument(chunks, { maxSentences: 2 });

  assert.equal(summary.sentences.length, 2);
  assert.equal(summary.sentenceCount, 5);
  assert.equal(summary.truncated, false);
  assert.equal(summary.sentences[0].pages[0], 1);
  assert.deepEqual(summary.sentences.map(item => item.label), summary.sentences.map(item => "p. " + item.pages[0]));
  for (const item of summary.sentences) {
    const source = chunks.find(candidate => candidate.text.includes(item.text));
    assert.ok(source, "every summary sentence must come from the document");
    assert.deepEqual(item.pages, source.pageNumbers);
  }
});

test("summary respects maxSentences and is deterministic", () => {
  const chunks = [
    chunk("Mitochondria produce most of the cell energy. Ribosomes assemble proteins from amino acids. The nucleus stores genetic material. Vacuoles store water and nutrients.", 3)
  ];

  const first = summarizeDocument(chunks, { maxSentences: 3 });
  const second = summarizeDocument(chunks, { maxSentences: 3 });

  assert.equal(first.sentences.length, 3);
  assert.deepEqual(first.sentences, second.sentences);
  assert.ok(first.characterCount <= chunks[0].text.length);
});

test("summary handles empty input and rejects invalid arguments", () => {
  assert.equal(summarizeDocument([], { maxSentences: 3 }).sentences.length, 0);
  assert.equal(summarizeDocument([chunk("Too short.", 1)], { maxSentences: 3 }).sentences.length, 0);
  assert.throws(() => summarizeDocument("not chunks"), TypeError);
  assert.throws(() => summarizeDocument([], { maxSentences: 0 }), RangeError);
  assert.throws(() => summarizeDocument([], { maxSentences: 21 }), RangeError);
});

test("explain finds a definition sentence and reports its page", () => {
  const chunks = [
    chunk("Osmosis is the movement of water across a selectively permeable membrane. Water moves from high concentration to low concentration. Cells rely on osmosis to regulate pressure.", 4, 0)
  ];

  const result = explainSelection(chunks, "Cells rely on osmosis to regulate pressure.");

  const definition = result.definitions.find(item => item.term.toLowerCase() === "osmosis");
  assert.ok(definition, "expected a definition for osmosis");
  assert.equal(definition.label, "p. 4");
  assert.match(definition.text, /^Osmosis is the movement/);
  assert.ok(result.keyTerms.some(item => item.term === "osmosis"));
  assert.equal(result.foundInDocument, true);
});

test("explain preserves the original surface form of key terms", () => {
  const chunks = [chunk("Osmosis is the movement of water across a membrane.", 2)];
  const result = explainSelection(chunks, "Cells use Osmosis to balance water pressure.");
  const term = result.keyTerms.find(item => item.term === "osmosis");
  assert.ok(term);
  assert.equal(term.surface, "Osmosis");
});

test("explain lists related sentences ranked by shared key terms with pages", () => {
  const chunks = [
    chunk("Cells rely on osmosis to regulate pressure. Osmosis is the movement of water across a membrane.", 4, 0),
    chunk("Cells use osmosis and diffusion to regulate water pressure in tissues.", 5, 1),
    chunk("The library closes at six in the evening.", 6, 2)
  ];

  const result = explainSelection(chunks, "Cells rely on osmosis to regulate pressure.");

  assert.equal(result.related.length, 1);
  assert.equal(result.related[0].pages[0], 5);
  assert.ok(result.related[0].sharedTerms >= 2);
  assert.ok(!result.related[0].text.includes("library"));
});

test("explain never reuses the selected sentence as its own definition or relation", () => {
  const chunks = [chunk("Cells rely on osmosis to regulate pressure.", 4)];
  const result = explainSelection(chunks, "Cells rely on osmosis to regulate pressure.");
  assert.deepEqual(result.definitions, []);
  assert.deepEqual(result.related, []);
  assert.ok(result.missingTerms.length > 0);
});

test("explain rejects selections shorter than 20 characters", () => {
  assert.throws(() => explainSelection([chunk("text", 1)], "osmosis"), /at least 20 characters/);
  assert.throws(() => explainSelection([chunk("text", 1)], ""), /at least 20 characters/);
});

test("explain truncates oversized selections instead of failing", () => {
  const longSelection = "Osmosis and diffusion move water across membranes. ".repeat(200);
  const result = explainSelection([chunk(longSelection, 7)], longSelection);
  assert.equal(result.selectionTruncated, true);
  assert.ok(result.selectedSentences.length > 0);
  assert.ok(result.selectedSentences.length <= 5);
});

test("labels follow the document type instead of always saying p.", () => {
  const slideChunks = [
    { documentId: "slides-1", chunkIndex: 0, pageNumbers: [2], text: "Osmosis is the movement of water across a membrane. Cells rely on osmosis to regulate pressure." },
    { documentId: "slides-1", chunkIndex: 1, pageNumbers: [3], text: "Osmosis and diffusion move water and pressure between cells." }
  ];
  const slideSummary = summarizeDocument(slideChunks, { maxSentences: 2, fileType: "pptx" });
  assert.ok(slideSummary.sentences.every(item => /^slides? \d/.test(item.label)), slideSummary.sentences.map(item => item.label).join(" | "));

  const slideExplain = explainSelection(slideChunks, "Cells rely on osmosis to regulate pressure.", { fileType: "pptx" });
  assert.ok(slideExplain.definitions.every(item => /^slides? \d/.test(item.label)));
  assert.ok(slideExplain.related.length > 0);
  assert.ok(slideExplain.related.every(item => /^slides? \d/.test(item.label)));

  const docChunks = [
    { documentId: "doc-1", chunkIndex: 0, pageNumbers: [1], text: "Osmosis is the movement of water across a membrane. Cells rely on osmosis to regulate pressure." }
  ];
  const docSummary = summarizeDocument(docChunks, { maxSentences: 1, fileType: "docx" });
  assert.match(docSummary.sentences[0].label, /^section 1$/);
});
