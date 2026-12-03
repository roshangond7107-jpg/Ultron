import test from "node:test";
import assert from "node:assert/strict";
import { createStudyWorkspace } from "../src/study/study-workspace.js";

function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) };
}

test("flashcards can be generated from Q/A, term-definition and prose note lines", () => {
  const w = createStudyWorkspace({ storage: storage(), now: () => 1000 });
  const note = w.notes.add("Cell Biology", "Q: What is ATP? | A: Cellular energy currency.\nMitochondria: Site of ATP synthesis.\nPhotosynthesis converts light energy into chemical energy.", ["Biology"]);
  const cards = w.flashcards.fromNote(note.id);
  assert.equal(cards.length, 3);
  assert.equal(cards[0].front, "What is ATP?");
  assert.equal(cards[0].back, "Cellular energy currency.");
  assert.equal(cards[1].front, "Mitochondria");
  assert.equal(cards[1].topic, "Biology");
  assert.match(cards[2].front, /Recall: Cell Biology/);
});

test("note-to-flashcard generation is bounded and safely handles missing or empty notes", () => {
  const w = createStudyWorkspace({ storage: storage() });
  assert.deepEqual(w.flashcards.fromNote("missing"), []);
  const note = w.notes.add("Empty note", "");
  assert.deepEqual(w.flashcards.fromNote(note.id), []);
  const many = w.notes.add("Long note", Array.from({length:30},(_,i)=>"This is a sufficiently long factual statement number "+i+".").join("\n"));
  assert.equal(w.flashcards.fromNote(many.id).length, 20);
});
