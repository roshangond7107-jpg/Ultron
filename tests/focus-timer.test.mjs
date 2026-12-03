import test from "node:test";
import assert from "node:assert/strict";
import { createFocusTimer } from "../src/study/focus-timer.js";

function memoryStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
}

test("focus sessions persist locally and validate durations", () => {
  const now = new Date(2026, 11, 3, 12).getTime();
  const timer = createFocusTimer({ storage: memoryStorage(), now: () => now });
  const item = timer.record(25, now, "Biology");
  assert.equal(item.minutes, 25);
  assert.equal(timer.list().length, 1);
  assert.throws(() => timer.record(0, now), /between 1 and 180/);
  assert.throws(() => timer.record(25, Number.NaN), /valid completion time/);
});

test("focus statistics calculate daily totals and consecutive-day streaks", () => {
  const now = new Date(2026, 11, 3, 12).getTime();
  const timer = createFocusTimer({ storage: memoryStorage(), now: () => now });
  timer.record(25, new Date(2026, 11, 1, 12).getTime(), "Biology");
  timer.record(30, new Date(2026, 11, 2, 12).getTime(), "Physics");
  timer.record(45, now, "Chemistry");
  assert.deepEqual(timer.stats(), {
    totalSessions: 3, totalMinutes: 100, todaySessions: 1,
    streakDays: 3, weekSessions: 3, weekMinutes: 100
  });
});

test("a missed day breaks the current streak but preserves history", () => {
  const now = new Date(2026, 11, 5, 12).getTime();
  const timer = createFocusTimer({ storage: memoryStorage(), now: () => now });
  timer.record(25, new Date(2026, 11, 1, 12).getTime());
  timer.record(25, new Date(2026, 11, 3, 12).getTime());
  assert.equal(timer.stats().streakDays, 0);
  assert.equal(timer.stats().totalSessions, 2);
});

test("history is sorted newest first and uses a safe default subject", () => {
  const timer = createFocusTimer({ storage: memoryStorage(), now: () => 1000 });
  timer.record(15, 1000, "");
  timer.record(30, 2000, "Revision");
  assert.deepEqual(timer.list().map(item => item.subject), ["Revision", "Study"]);
});
