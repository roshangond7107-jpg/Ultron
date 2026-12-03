import test from "node:test";
import assert from "node:assert/strict";
import { createStudyWorkspace } from "../src/study/study-workspace.js";

function storageWithFlashcards(cards) {
  const values = new Map([["oracle_study_flashcards", JSON.stringify(cards)]]);
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) };
}

test("new flashcards start with SM-2 ease factor and repetition state", () => {
  const w = createStudyWorkspace({ storage: storageWithFlashcards([]), now: () => 1000 });
  const card = w.flashcards.add("Question", "Answer");
  assert.equal(card.easeFactor, 2.5);
  assert.equal(card.repetitions, 0);
  assert.equal(card.algorithmVersion, 2);
});

test("SM-2 schedules 1 day, then 6 days, then ease-factor intervals", () => {
  let now = 1000;
  const w = createStudyWorkspace({ storage: storageWithFlashcards([]), now: () => now });
  const card = w.flashcards.add("Question", "Answer");
  const first = w.flashcards.review(card.id, 5);
  assert.equal(first.intervalDays, 1);
  assert.equal(first.repetitions, 1);
  assert.equal(first.easeFactor, 2.6);
  now += 86400000;
  const second = w.flashcards.review(card.id, 5);
  assert.equal(second.intervalDays, 6);
  assert.equal(second.repetitions, 2);
  assert.equal(second.easeFactor, 2.7);
  now += 6 * 86400000;
  const third = w.flashcards.review(card.id, 5);
  assert.equal(third.intervalDays, 17);
  assert.equal(third.repetitions, 3);
});

test("low-quality flashcard review resets repetitions and schedules a short retry", () => {
  let now = 1000;
  const w = createStudyWorkspace({ storage: storageWithFlashcards([]), now: () => now });
  const card = w.flashcards.add("Question", "Answer");
  w.flashcards.review(card.id, 5);
  now += 86400000;
  const reset = w.flashcards.review(card.id, 2);
  assert.equal(reset.repetitions, 0);
  assert.equal(reset.intervalDays, 1);
  assert.equal(reset.lastQuality, 2);
  assert.ok(reset.easeFactor >= 1.3);
});

test("legacy flashcards migrate without losing due dates, review counts or content", () => {
  const legacy = { id: "legacy-1", front: "Old question", back: "Old answer", topic: "Biology", dueAt: 123456, intervalDays: 3, reviews: 2, createdAt: 10 };
  const storage = storageWithFlashcards([legacy]);
  const w = createStudyWorkspace({ storage });
  const migrated = w.flashcards.list()[0];
  assert.equal(migrated.front, legacy.front);
  assert.equal(migrated.back, legacy.back);
  assert.equal(migrated.dueAt, legacy.dueAt);
  assert.equal(migrated.reviews, 2);
  assert.equal(migrated.easeFactor, 2.5);
  assert.equal(migrated.repetitions, 2);
  assert.equal(migrated.algorithmVersion, 2);
  assert.deepEqual(JSON.parse(storage.getItem("oracle_study_flashcards"))[0], migrated);
});
