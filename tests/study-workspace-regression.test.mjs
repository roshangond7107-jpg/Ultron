import test from "node:test";
import assert from "node:assert/strict";
import { createStudyWorkspace } from "../src/study/study-workspace.js";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    snapshot: () => new Map(values)
  };
}

test("tasks support list, add, update, complete, remove and safe defaults", () => {
  let now = 1000;
  const w = createStudyWorkspace({ storage: memoryStorage(), now: () => now });
  assert.deepEqual(w.tasks.list(), []);
  const task = w.tasks.add(" Revise Biology ", { priority: "high", dueAt: new Date(5000) });
  assert.equal(task.title, "Revise Biology");
  assert.equal(task.priority, "high");
  assert.equal(task.done, false);
  now = 2000;
  assert.equal(w.tasks.update(task.id, { title: "Cell Biology", priority: "low" }).title, "Cell Biology");
  assert.equal(w.tasks.complete(task.id).completedAt, 2000);
  assert.equal(w.tasks.list()[0].done, true);
  assert.equal(w.tasks.remove(task.id), true);
  assert.equal(w.tasks.remove(task.id), false);
  assert.throws(() => w.tasks.add("   "), /title is required/);
});

test("notes preserve bounded tags and support update and remove", () => {
  const w = createStudyWorkspace({ storage: memoryStorage() });
  const note = w.notes.add("NCERT", "Cell chapter", [" biology ", "", ...Array(25).fill("revision")]);
  assert.equal(note.tags.length, 20);
  assert.equal(w.notes.update(note.id, { body: "Updated", tags: ["NEET"] }).body, "Updated");
  assert.deepEqual(w.notes.list()[0].tags, ["NEET"]);
  assert.equal(w.notes.remove(note.id), true);
});

test("timetable validates dates, sorts next class and supports edits", () => {
  let now = 1000;
  const w = createStudyWorkspace({ storage: memoryStorage(), now: () => now });
  const later = w.timetable.add("Chemistry", 5000);
  const sooner = w.timetable.add("Physics", 3000);
  assert.equal(w.timetable.next().id, sooner.id);
  assert.equal(w.timetable.update(sooner.id, { title: "Physics lecture" }).title, "Physics lecture");
  now = 3000;
  assert.equal(w.timetable.next().id, sooner.id);
  assert.equal(w.timetable.remove(later.id), true);
  assert.throws(() => w.timetable.add("Invalid", "not-a-date"), /Valid class time/);
});

test("reminders support due, snooze, notify, repeat, edit and remove", () => {
  let now = 1000;
  const w = createStudyWorkspace({ storage: memoryStorage(), now: () => now });
  const reminder = w.reminders.add("Revise", 1000, "daily");
  assert.equal(w.reminders.due().length, 1);
  assert.equal(w.reminders.snooze(reminder.id, 15).snoozedUntil, 901000);
  now = 901000;
  assert.equal(w.reminders.due().length, 1);
  const notified = w.reminders.markNotified(reminder.id);
  assert.equal(notified.at, 87301000);
  assert.equal(w.reminders.due().length, 0);
  assert.equal(w.reminders.update(reminder.id, { title: "Revise Biology", repeat: "weekly" }).repeat, "weekly");
  assert.equal(w.reminders.remove(reminder.id), true);
});

test("exams support countdown and removal", () => {
  let now = Date.UTC(2026, 11, 1);
  const w = createStudyWorkspace({ storage: memoryStorage(), now: () => now });
  const exam = w.exams.add("NEET", now + 3 * 86400000);
  assert.equal(w.exams.countdown(exam.id), 3);
  now += 4 * 86400000;
  assert.equal(w.exams.countdown(exam.id), -1);
  assert.equal(w.exams.remove(exam.id), true);
  assert.equal(w.exams.countdown(exam.id), null);
});

test("flashcards are due initially and schedule next review from quality score", () => {
  let now = 1000;
  const w = createStudyWorkspace({ storage: memoryStorage(), now: () => now });
  const card = w.flashcards.add("Question", "Answer", "Biology");
  assert.equal(w.flashcards.due().length, 1);
  const reviewed = w.flashcards.review(card.id, 5);
  assert.equal(reviewed.intervalDays, 1);
  assert.equal(reviewed.reviews, 1);
  assert.equal(w.flashcards.due().length, 0);
  now += 86400000;
  assert.equal(w.flashcards.due().length, 1);
  assert.equal(w.flashcards.remove(card.id), true);
});

test("mistakes and lessons retain edits and review state", () => {
  const w = createStudyWorkspace({ storage: memoryStorage() });
  const mistake = w.mistakes.add("Question", "Correct answer", "Genetics");
  assert.equal(w.mistakes.markReviewed(mistake.id).reviewed, true);
  assert.equal(w.mistakes.remove(mistake.id), true);
  const lesson = w.lessons.add("Cell cycle", "Mitosis and meiosis");
  assert.equal(w.lessons.update(lesson.id, { title: "Cell division" }).title, "Cell division");
  assert.equal(w.lessons.remove(lesson.id), true);
});

test("quiz scores validate and quiz history remains searchable", () => {
  const w = createStudyWorkspace({ storage: memoryStorage() });
  const result = w.quiz.record("Biology", 8, 10);
  assert.equal(result.percent, 80);
  assert.equal(w.quiz.history().length, 1);
  assert.throws(() => w.quiz.record("Physics", 11, 10), /Invalid quiz score/);
  assert.throws(() => w.quiz.record("Physics", 1, 0), /Invalid quiz score/);
});

test("study sessions calculate duration and preserve subject analytics", () => {
  let now = 1000;
  const w = createStudyWorkspace({ storage: memoryStorage(), now: () => now });
  const session = w.sessions.start("Physics");
  now += 35 * 60000;
  const stopped = w.sessions.stop(session.id);
  assert.equal(stopped.durationMinutes, 35);
  assert.equal(w.sessions.list()[0].subject, "Physics");
  assert.equal(w.sessions.stop("missing"), null);
  assert.equal(w.weeklyAnalytics().studyMinutes, 35);
});

test("PDF library stores only local-file metadata, clamps page and deduplicates bookmarks", () => {
  const w = createStudyWorkspace({ storage: memoryStorage() });
  const pdf = w.pdf.add("NCERT.pdf", 120);
  assert.equal(pdf.storageMode, "local-file-required");
  assert.equal(w.pdf.setPage(pdf.id, 999).lastPage, 120);
  w.pdf.bookmark(pdf.id, 12);
  w.pdf.bookmark(pdf.id, 12);
  assert.deepEqual(w.pdf.list()[0].bookmarks, [12]);
  assert.ok(w.pdf.resume(pdf.id).lastOpenedAt);
  assert.equal(w.pdf.remove(pdf.id), true);
});

test("settings, daily summary and focus plan keep expected defaults and bounds", () => {
  let now = Date.UTC(2026, 11, 3, 10);
  const w = createStudyWorkspace({ storage: memoryStorage(), now: () => now });
  assert.deepEqual(w.settings.get(), {});
  w.settings.set({ theme: "dark" });
  assert.deepEqual(w.settings.get(), { theme: "dark" });
  assert.deepEqual(w.focusPlan(1, 100), { focusMinutes: 5, breakMinutes: 30, cycles: 4 });
  assert.deepEqual(w.dailySummary(), { day: "2026-12-03", completedTasks: 0, studyMinutes: 0, quizCount: 0, averageQuizPercent: null });
});

test("backup and restore round-trip all collections and settings without sharing object references", () => {
  const a = createStudyWorkspace({ storage: memoryStorage() });
  a.tasks.add("Backed up task");
  a.notes.add("Backed up note", "Text");
  a.settings.set({ compact: true });
  const b = createStudyWorkspace({ storage: memoryStorage() });
  assert.equal(b.restore(a.backup()), true);
  const restored = b.tasks.list();
  restored[0].title = "mutated outside";
  assert.equal(b.tasks.list()[0].title, "Backed up task");
  assert.deepEqual(b.settings.get(), { compact: true });
});

test("storage failures do not silently claim writes succeeded", () => {
  const broken = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
  const w = createStudyWorkspace({ storage: broken });
  assert.throws(() => w.tasks.add("Must not disappear"), /Local storage unavailable or full/);
});

test("collection prefixes isolate separate Study Hub profiles", () => {
  const storage = memoryStorage();
  const a = createStudyWorkspace({ storage, prefix: "profile-a_" });
  const b = createStudyWorkspace({ storage, prefix: "profile-b_" });
  a.tasks.add("A task");
  assert.equal(b.tasks.list().length, 0);
  assert.equal(a.dataStatus().localOnly, true);
  assert.equal(a.dataStatus().collections, 12);
});
