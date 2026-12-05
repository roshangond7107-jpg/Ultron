import test from "node:test";
import assert from "node:assert/strict";
import { createTaskJournal } from "../src/agents/task-journal.js";

function memoryStorage(seed = null) {
  let value = seed;
  return {
    getItem() { return value; },
    setItem(_key, next) { value = next; },
    removeItem() { value = null; },
    raw() { return value; }
  };
}

test("stores only generic lifecycle metadata and rejects user content", () => {
  const storage = memoryStorage();
  const journal = createTaskJournal({ storage, now: () => 1000 });
  assert.equal(journal.create({
    id: "task-private-1",
    title: "Private task title",
    summary: "Private prompt",
    prompt: "secret prompt",
    token: "credential",
    totalSteps: 2
  }), null);
  assert.equal(storage.raw(), null);

  const task = journal.create({ id: "task-safe-1", totalSteps: 3 });
  assert.equal(task.title, "ORACLE task");
  assert.equal(task.status, "queued");
  assert.equal(task.step, 0);
  assert.equal(task.totalSteps, 3);
  assert.equal(storage.raw().includes("Private"), false);
  assert.equal(storage.raw().includes("secret"), false);
  assert.equal(storage.raw().includes("credential"), false);
  assert.equal(storage.raw().includes("summary"), false);
});

test("enforces legal state transitions and bounded progress", () => {
  let time = 100;
  const journal = createTaskJournal({ storage: memoryStorage(), now: () => ++time });
  journal.create({ id: "task-state-1", totalSteps: 4 });
  assert.equal(journal.update("task-state-1", { status: "completed" }), null);
  assert.equal(journal.update("task-state-1", { status: "running" }).status, "running");
  assert.equal(journal.update("task-state-1", { step: 2 }).step, 2);
  assert.equal(journal.update("task-state-1", { step: 1 }), null);
  assert.equal(journal.update("task-state-1", { totalSteps: 8 }), null);
  assert.equal(journal.update("task-state-1", { step: 5 }), null);
  assert.equal(journal.update("task-state-1", { title: "Do not persist" }), null);
  assert.equal(journal.update("task-state-1", { status: "waiting-approval" }).requiresApproval, true);
  assert.equal(journal.update("task-state-1", { status: "running" }).requiresApproval, false);
  assert.equal(journal.update("task-state-1", { status: "completed" }).status, "completed");
  assert.equal(journal.update("task-state-1", { status: "running" }), null);
});

test("recovery marks queued, running, paused and approval-waiting tasks interrupted without resuming", () => {
  let time = 100;
  const storage = memoryStorage();
  const first = createTaskJournal({ storage, now: () => ++time });
  first.create({ id: "task-running-1", totalSteps: 5 });
  first.update("task-running-1", { status: "running", step: 2 });
  first.create({ id: "task-queued-1" });
  first.create({ id: "task-paused-1" });
  first.update("task-paused-1", { status: "running" });
  first.update("task-paused-1", { status: "paused" });
  first.create({ id: "task-approval-1", status: "waiting-approval" });

  time = 200;
  const next = createTaskJournal({ storage, now: () => ++time });
  assert.equal(next.recoverInterrupted(), 4);
  for (const id of ["task-running-1", "task-queued-1", "task-paused-1", "task-approval-1"]) {
    assert.equal(next.get(id).status, "interrupted");
    assert.equal(next.get(id).requiresApproval, true);
  }
  assert.equal(next.get("task-running-1").step, 2);
  assert.equal(next.recoverInterrupted(), 0);
  assert.equal(next.update("task-running-1", { status: "running" }), null);
});

test("rejects duplicate IDs, malformed IDs and unsafe initial states", () => {
  const journal = createTaskJournal({ storage: memoryStorage(), now: () => 10 });
  assert.equal(journal.create({ id: "../unsafe" }), null);
  assert.equal(journal.create({ id: "task-invalid", status: "running" }), null);
  assert.ok(journal.create({ id: "task-valid-1" }));
  assert.equal(journal.create({ id: "task-valid-1" }), null);
});

test("bounds retained records and returns immutable snapshots", () => {
  let time = 0;
  const journal = createTaskJournal({ storage: memoryStorage(), maxEntries: 2, now: () => ++time });
  journal.create({ id: "task-one-1" });
  journal.create({ id: "task-two-1" });
  journal.create({ id: "task-three-1" });
  assert.equal(journal.list().length, 2);
  assert.equal(journal.get("task-one-1"), null);
  assert.equal(journal.list()[0].id, "task-three-1");
  assert.equal(Object.isFrozen(journal.get("task-two-1")), true);
  assert.equal(Object.isFrozen(journal.list()), true);
});

test("corrupt or oversized storage is never silently overwritten", () => {
  const storage = memoryStorage("{not valid json");
  const journal = createTaskJournal({ storage, now: () => 10 });
  assert.deepEqual(journal.health(), { available: false, corrupt: true, count: 0, version: 1 });
  assert.equal(journal.create({ id: "task-new-1" }), null);
  assert.equal(storage.raw(), "{not valid json");
  assert.equal(journal.clear(), true);
  assert.ok(journal.create({ id: "task-new-1" }));

  const oversized = createTaskJournal({ storage: memoryStorage("x".repeat(256_001)), now: () => 10 });
  assert.equal(oversized.health().corrupt, true);
  assert.equal(oversized.create({ id: "task-new-2" }), null);
});

test("storage failures do not throw or block the task journal caller", () => {
  const unavailable = createTaskJournal({ storage: null, now: () => 10 });
  assert.equal(unavailable.create({ id: "task-offline-1" }), null);
  assert.equal(unavailable.health().available, false);
  const quota = {
    getItem() { return null; },
    setItem() { throw new Error("quota"); },
    removeItem() {}
  };
  const journal = createTaskJournal({ storage: quota, now: () => 10 });
  assert.equal(journal.create({ id: "task-quota-1" }), null);
  assert.equal(journal.health().available, false);
});

test("supports filtering, removal and explicit clear", () => {
  const storage = memoryStorage();
  const journal = createTaskJournal({ storage, now: () => 100 });
  journal.create({ id: "task-filter-1" });
  journal.create({ id: "task-filter-2" });
  journal.update("task-filter-2", { status: "running" });
  assert.equal(journal.list({ status: "running" }).length, 1);
  assert.equal(journal.remove("task-filter-1"), true);
  assert.equal(journal.remove("task-missing-1"), false);
  assert.equal(journal.clear(), true);
  assert.equal(journal.list().length, 0);
});
