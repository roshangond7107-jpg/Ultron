import test from "node:test";
import assert from "node:assert/strict";
import { buildFlashcardFromSelection } from "../src/study/document-flashcards.js";

test("builds a definition flashcard with verified document and page provenance", () => {
  const card = buildFlashcardFromSelection({
    selection: "Osmosis is the movement of water molecules across a selectively permeable membrane.",
    chunks: [{ chunkIndex: 0, pageNumbers: [3], text: "Osmosis is the movement of water molecules across a selectively permeable membrane." }],
    documentName: "biology.pdf",
    fileType: "pdf"
  });

  assert.equal(card.pageLabel, "p. 3");
  assert.equal(card.topic, "biology.pdf");
  assert.match(card.front, /^Define: Osmosis \[biology\.pdf · p\. 3\]$/);
  assert.match(card.back, /Osmosis is the movement/);
  assert.match(card.back, /\[biology\.pdf · p\. 3\]$/);
});

test("uses slide/section labels for Office/text documents and falls back cleanly without chunks", () => {
  const slideCard = buildFlashcardFromSelection({
    selection: "Electric flux measures field lines passing through a surface area.",
    chunks: [{ chunkIndex: 1, pageNumbers: [4], text: "Electric flux measures field lines passing through a surface area." }],
    documentName: "physics.pptx",
    fileType: "pptx",
    topic: "Electrostatics"
  });
  assert.equal(slideCard.pageLabel, "slide 4");
  assert.equal(slideCard.topic, "Electrostatics");
  assert.match(slideCard.front, /\[physics\.pptx · slide 4\]/);

  const unsavedCard = buildFlashcardFromSelection({
    selection: "Always verify experimental boundary conditions before simplifying."
  });
  assert.equal(unsavedCard.pageLabel, "");
  assert.equal(unsavedCard.topic, "Document Study");
  assert.match(unsavedCard.front, /^Key point \(/);
});

test("rejects selections shorter than 15 characters", () => {
  assert.throws(() => buildFlashcardFromSelection({ selection: "too short" }), /at least 15 characters/);
});
