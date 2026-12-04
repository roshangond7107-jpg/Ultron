import test from "node:test";
import assert from "node:assert/strict";
import { createTaskJournal } from "../src/agents/task-journal.js";

function memoryStorage(seed = null) {
  let value = seed;
  return {
    getItem(key) { return value; },
    setItem(key, next) { value = next; },
    removeItem() { value = null; },
    raw() { return value; }
  };
}

test("stores bounded task metadata without persisting arbitrary inputs or outputs", () => {
  const storage = memoryStorage();
  const journal = createTaskJournal({ storage, now: () => 1000 });
  const task = journal.create({
    id: "task-1",
    title: "Prepare study summary",
    summary: "Local task metadata only",
    totalSteps: 3,
    input: { prompt: "private prompt", token: "secret" },
    output: "private output"
  });
  assert.equal(task.status, "queued");
  assert.equal(task.step, 0);
  assert.equal(task.totalSteps, 3);
  assert.equal(storage.raw().includes("private prompt"), false);
  assert.equal(storage.raw().includes("secret"), false);
  assert.equal(storage.raw().includes("private output"), false);
  assert.equal(journal.get("task-1").title, "Prepare study summary");
});

test("enforces legal task-state transitions and bounded progress", () => {
  let time = 100;
  const journal = createTaskJournal({ storage: memoryStorage(), now: () => ++time });
  journal.create({ id: "task-2", title: "Research task", totalSteps: 4 });
  assert.equal(journal.update("task-2", { status: "completed" }), null);
  assert.equal(journal.update("task-2", { status: "running" }).status, "running");
  assert.equal(journal.update("task-2", { step: 2 }).step, 2);
  assert.equal(journal.update("task-2", { step: 5 }), null);
  assert.equal(journal.update("task-2", { status: "waiting-approval" }).requiresApproval, true);
  assert.equal(journal.update("task-2", { status: "completed" }), null);
  assert.equal(journal.update("task-2", { status: "queued" }).status, "queued");
  assert.equal(journal.update("task-2", { status: "running" }).status, "running");
  assert.equal(journal.update("task-2", { status: "completed" }).status, "completed");
  assert.equal(journal.update("task-2", { status: "running" }), null);
});

test("recovery marks in-flight tasks interrupted and never resumes them", () => {
  let time = 100;
  const storage = memoryStorage();
  const firstSession = createTaskJournal({ storage, now: () => ++time });
  firstSession.create({ id: "task-running", title: "In progress", totalSteps: 5 });
  firstSession.update("task-running", { status: "running", step: 2 });
  firstSession.create({ id: "task-queued", title: "Waiting in queue" });
  firstSession.create({ id: "task-paused", title: "Paused task" });
  firstSession.update("task-paused", { status: "running" });
  firstSession.update("task-paused", { status: "paused" });
  firstSession.create({ id: "task-approval", title: "Approval pending", status: "waiting-approval" });

  time = 200;
  const nextSession = createTaskJournal({ storage, now: () => ++time });
  assert.equal(nextSession.recoverInterrupted(), 4);
  for (const id of ["task-running", "task-queued", "task-paused", "task-approval"]) {
    assert.equal(nextSession.get(id).status, "interrupted");
    assert.equal(nextSession.get(id).requiresApproval, true);
  }
  assert.equal(nextSession.get("task-running").step, 2);
  assert.equal(nextSession.recoverInterrupted(), 0);
});

test("rejects duplicate IDs, invalid identifiers and unsafe initial states", () => {
  const journal = createTaskJournal({ storage: memoryStorage(), now: () => 10 });
  assert.equal(journal.create({ id: "../unsafe", title: "No" }), null);
  assert.equal(journal.create({ id: "valid-id", title: "Task", status: "running" }), null);
  assert.ok(journal.create({ id: "valid-id", title: "Task" }));
  assert.equal(journal.create({ id: "valid-id", title: "Duplicate" }), null);
});

test("sanitizes display metadata and bounds retained records", () => {
  let time = 0;
  const journal = createTaskJournal({ storage: memoryStorage(), maxEntries: 2, now: () => ++time });
  journal.create({ id: "one", title: " First\nTask " });
  journal.create({ id: "two", title: "Second\u0000Task" });
  journal.create({ id: "three", title: "Third" });
  assert.equal(journal.list().length, 2);
  assert.equal(journal.get("one"), null);
  assert.equal(journal.get("two").title, "Second Task");
  assert.equal(journal.get("three").title, "Third");
  assert.equal(journal.list()[0].id, "three");
});

test("corrupt storage is not silently overwritten; explicit clear restores it", () => {
  const storage = memoryStorage("{not valid json");
  const journal = createTaskJournal({ storage, now: () => 10 });
  assert.deepEqual(journal.health(), { available: false, corrupt: true, count: 0, version: 1 });
  assert.equal(journal.create({ id: "new", title: "New task" }), null);
  assert.equal(storage.raw(), "{not valid json");
  assert.equal(journal.clear(), true);
  assert.equal(journal.create({ id: "new", title: "New task" }).id, "new");
});

test("refuses to overwrite a journal containing malformed records", () => {
  const storage = memoryStorage(JSON.stringify({
    version: 1,
    records: [{ id: "bad", status: "running", title: "Missing required fields" }]
  }));
  const journal = createTaskJournal({ storage, now: () => 10 });
  assert.equal(journal.health().corrupt, true);
  assert.equal(journal.create({ id: "new", title: "New task" }), null);
  assert.equal(storage.raw().includes("Missing required fields"), true);
});

test("handles unavailable or quota-limited storage without throwing", () => {
  const unavailable = createTaskJournal({ storage: null, now: () => 10 });
  assert.equal(unavailable.create({ id: "task", title: "Task" }), null);
  assert.equal(unavailable.health().available, false);

  const quota = {
    getItem() { return null; },
    setItem() { throw new Error("quota"); },
    removeItem() {}
  };
  const journal = createTaskJournal({ storage: quota, now: () => 10 });
  assert.equal(journal.create({ id: "task", title: "Task" }), null);
  assert.equal(journal.health().available, true);
});

test("supports filtering, immutable snapshots, removal and clearing", () => {
  const storage = memoryStorage();
  const journal = createTaskJournal({ storage, now: () => 100 });
  journal.create({ id: "one", title: "One" });
  journal.create({ id: "two", title: "Two" });
  journal.update("two", { status: "running" });
  assert.equal(journal.list({ status: "running" }).length, 1);
  assert.equal(Object.isFrozen(journal.get("one")), true);
  assert.equal(journal.remove("one"), true);
  assert.equal(journal.remove("missing"), false);
  assert.equal(journal.clear(), true);
  assert.equal(journal.list().length, 0);
});
