import test from "node:test";
import assert from "node:assert/strict";
import { createProactiveScheduler } from "../src/runtime/proactive-scheduler.js";

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val))
  };
}

test("proactive scheduler requires explicit opt-in and runs due local vs online research schedules", async () => {
  let online = false;
  let nowMs = 1_000_000;
  const notified = [];
  const researched = [];
  const storage = createMemoryStorage();

  const scheduler = createProactiveScheduler({
    storage,
    now: () => nowMs,
    isOnline: () => online,
    onNotify: item => notified.push(item),
    onResearch: item => researched.push(item)
  });

  const denied = scheduler.addSchedule({ kind: "reminder", title: "Review flashcards", intervalMs: 60_000 });
  assert.equal(denied.ok, false);
  assert.equal(denied.code, "OPT_IN_REQUIRED");

  scheduler.setOptIn(true);
  const rem = scheduler.addSchedule({ kind: "reminder", title: "Review flashcards", intervalMs: 60_000, firstRunAt: nowMs + 60_000 });
  const res = scheduler.addSchedule({ kind: "research", title: "AI safety updates", intervalMs: 120_000, firstRunAt: nowMs + 60_000 });
  assert.equal(rem.ok, true);
  assert.equal(res.ok, true);

  nowMs += 60_000;
  const offlineTick = await scheduler.runDue();
  assert.deepEqual(offlineTick.executed, [rem.schedule.id]);
  assert.equal(offlineTick.skipped[0].id, res.schedule.id);
  assert.equal(offlineTick.skipped[0].reason, "offline");
  assert.equal(notified.length, 1);
  assert.equal(researched.length, 0);

  online = true;
  const onlineTick = await scheduler.runDue();
  assert.deepEqual(onlineTick.executed, [res.schedule.id]);
  assert.equal(researched.length, 1);
});

test("proactive scheduler enforces pause, revoke, quiet hours, and emergency lock controls", async () => {
  let locked = false;
  let nowMs = new Date("2026-12-19T14:00:00").getTime();
  const notified = [];
  const storage = createMemoryStorage();

  const scheduler = createProactiveScheduler({
    storage,
    now: () => nowMs,
    isOnline: () => true,
    isLocked: () => locked,
    onNotify: item => notified.push(item)
  });

  scheduler.setOptIn(true);
  const added = scheduler.addSchedule({ kind: "study-review", title: "Organic chemistry", intervalMs: 60_000, firstRunAt: nowMs });
  assert.equal(added.ok, true);

  scheduler.pause(added.schedule.id);
  assert.deepEqual((await scheduler.runDue()).executed, []);

  scheduler.resume(added.schedule.id);
  locked = true;
  const lockedTick = await scheduler.runDue();
  assert.equal(lockedTick.reason, "emergency-locked");

  locked = false;
  scheduler.setQuietHours({ enabled: true, startHour: 13, endHour: 16 });
  const quietTick = await scheduler.runDue();
  assert.equal(quietTick.reason, "quiet-hours");

  scheduler.setQuietHours({ enabled: false });
  assert.deepEqual((await scheduler.runDue()).executed, [added.schedule.id]);
  assert.equal(notified.length, 1);

  const revoked = scheduler.revokeAll();
  assert.equal(revoked.ok, true);
  assert.equal(revoked.removed, 1);
  assert.equal(scheduler.status().optIn, false);
  assert.equal(scheduler.status().total, 0);
});
