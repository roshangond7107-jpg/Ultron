import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Study Hub data and scheduling logic live in the dedicated study workspace module", async () => {
  const module = await readFile(new URL("../src/study/study-workspace.js", import.meta.url), "utf8");
  const runtime = await readFile(new URL("../src/runtime/boot.js", import.meta.url), "utf8");
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(module, /export function createStudyWorkspace/);
  for (const api of ["tasks", "notes", "timetable", "reminders", "exams", "flashcards", "mistakes", "lessons", "quiz", "sessions", "pdf", "planner", "revision", "backup", "restore", "dailySummary", "weeklyAnalytics"]) {
    assert.ok(module.includes(api), "study workspace API missing: " + api);
  }
  assert.match(runtime, /study: studyWorkspace/);
  assert.match(dashboard, /window\.ULTRON\?\.study/);
  assert.match(worker, /src\/study\/study-workspace\.js/);
});

test("Study Hub UI remains a presentation layer consuming the shared workspace API", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  assert.match(dashboard, /function mountStudyHub\(\)/);
  assert.match(dashboard, /api\.dailySummary\(\)/);
  assert.match(dashboard, /api\.weeklyAnalytics\(\)/);
  assert.match(dashboard, /api\.tasks\.add/);
  assert.match(dashboard, /api\.flashcards\.review/);
  assert.match(dashboard, /api\.pdf\.bookmark/);
});
