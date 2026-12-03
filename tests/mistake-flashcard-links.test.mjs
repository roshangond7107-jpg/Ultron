import test from "node:test";
import assert from "node:assert/strict";
import { createStudyWorkspace } from "../src/study/study-workspace.js";

function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) };
}

test("mistake entries create linked flashcards carrying the same topic and source ID", () => {
  const w = createStudyWorkspace({ storage: storage(), now: () => 1000 });
  const mistake = w.mistakes.add("Why does ATP synthesis occur in mitochondria?", "The inner membrane hosts the electron transport chain.", "Cell Biology");
  const card = w.mistakes.createFlashcard(mistake.id);
  assert.equal(card.front, mistake.question);
  assert.equal(card.back, mistake.correctAnswer);
  assert.equal(card.topic, mistake.topic);
  assert.equal(card.sourceMistakeId, mistake.id);
  assert.equal(w.mistakes.relatedFlashcards(mistake.id)[0].id, card.id);
});

test("mistake flashcard creation is idempotent and topic links include related cards", () => {
  const w = createStudyWorkspace({ storage: storage() });
  const mistake = w.mistakes.add("Question", "Answer", "Genetics");
  const first = w.mistakes.createFlashcard(mistake.id);
  const second = w.mistakes.createFlashcard(mistake.id);
  w.flashcards.add("Another genetics card", "Related answer", "Genetics");
  assert.equal(first.id, second.id);
  assert.equal(w.mistakes.relatedFlashcards(mistake.id).length, 2);
  assert.equal(w.mistakes.createFlashcard("missing"), null);
  assert.deepEqual(w.mistakes.relatedFlashcards("missing"), []);
});
