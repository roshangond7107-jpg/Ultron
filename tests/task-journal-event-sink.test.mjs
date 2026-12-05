import test from "node:test";
import assert from "node:assert/strict";
import { createTaskJournal } from "../src/agents/task-journal.js";
import { createTaskJournalEventSink, createJournaledTaskManager } from "../src/agents/task-journal-event-sink.js";

function memoryStorage() {
  let value = null;
  return {
    getItem() { return value; },
    setItem(_key, next) { value = next; },
    removeItem() { value = null; }
  };
}

function event(taskId, eventId, type, status, extra = {}) {
  return { taskId, eventId, type, status, totalSteps: 3, ...extra };
}

test("bridges task-manager lifecycle and progress events into the journal", () => {
  let now = 100;
  const journal = createTaskJournal({ storage: memoryStorage(), now: () => ++now });
  const sink = createTaskJournalEventSink({ journal });
  const id = "task-m0abc-1";

  assert.equal(sink.handle(event(id, 1, "created", "waiting-approval")), true);
  assert.equal(journal.get(id).status, "waiting-approval");
  assert.equal(journal.get(id).requiresApproval, true);

  assert.equal(sink.handle(event(id, 2, "approval-required", "waiting-approval")), true);
  assert.equal(sink.handle(event(id, 3, "approval-granted", "running")), true);
  assert.equal(journal.get(id).status, "running");

  assert.equal(sink.handle(event(id, 4, "step-started", "running", { step: 1 })), true);
  assert.equal(sink.handle(event(id, 5, "step-completed", "running", { step: 1 })), true);
  assert.equal(journal.get(id).step, 1);

  assert.equal(sink.handle(event(id, 6, "paused", "paused", { step: 1 })), true);
  assert.equal(journal.get(id).status, "paused");
  assert.equal(sink.handle(event(id, 7, "resumed", "running", { step: 1 })), true);
  assert.equal(journal.get(id).status, "running");

  assert.equal(sink.handle(event(id, 8, "completed", "completed", { step: 3 })), true);
  assert.equal(journal.get(id).status, "completed");
});

test("tracks denied and cancelled outcomes without granting approval", () => {
  const journal = createTaskJournal({ storage: memoryStorage(), now: () => 200 });
  const sink = createTaskJournalEventSink({ journal });
  const denied = "task-denied-1";
  const cancelled = "task-cancel-1";

  sink.handle(event(denied, 1, "created", "waiting-approval"));
  assert.equal(sink.handle(event(denied, 2, "denied", "denied")), true);
  assert.equal(journal.get(denied).status, "denied");

  sink.handle(event(cancelled, 1, "created", "queued"));
  sink.handle(event(cancelled, 2, "started", "running"));
  assert.equal(sink.handle(event(cancelled, 3, "cancel-requested", "cancelling")), true);
  assert.equal(journal.get(cancelled).status, "running");
  assert.equal(sink.handle(event(cancelled, 4, "cancelled", "cancelled")), true);
  assert.equal(journal.get(cancelled).status, "cancelled");
});

test("ignores duplicate, stale, malformed and out-of-order events", () => {
  const journal = createTaskJournal({ storage: memoryStorage(), now: () => 300 });
  const sink = createTaskJournalEventSink({ journal });
  const id = "task-events-1";
  const created = event(id, 1, "created", "queued");
  assert.equal(sink.handle(created), true);
  assert.equal(sink.handle(created), false);
  assert.equal(sink.handle(event(id, 1, "started", "running")), false);
  assert.equal(sink.handle(event(id, 3, "started", "running")), true);
  assert.equal(sink.handle(event(id, 2, "completed", "completed")), false);
  assert.equal(journal.get(id).status, "running");
  assert.equal(sink.handle({ ...event(id, 4, "completed", "completed"), extra: "not allowed" }), false);
  assert.equal(sink.handle(event("../bad", 5, "completed", "completed")), false);
  assert.equal(sink.handle(event("task-events-1", 6, "completed", "unknown")), false);
  assert.equal(sink.handle(event("task-events-1", 6, "completed", "running")), false);
});

test("prevents progress regression after the bounded event cache evicts a task", () => {
  const journal = createTaskJournal({ storage: memoryStorage(), now: () => 350 });
  const sink = createTaskJournalEventSink({ journal, maxTrackedTasks: 1 });
  const older = "task-progress-old";
  const newer = "task-progress-new";

  assert.equal(sink.handle(event(older, 1, "created", "queued")), true);
  assert.equal(sink.handle(event(older, 2, "step-started", "running", { step: 2 })), true);
  assert.equal(journal.get(older).step, 2);

  // A second task evicts the first task's in-memory event-ID cursor.
  assert.equal(sink.handle(event(newer, 1, "created", "queued")), true);

  // A delayed lower-step event must not roll the persisted progress backwards.
  assert.equal(sink.handle(event(older, 3, "step-completed", "running", { step: 1 })), false);
  assert.equal(journal.get(older).step, 2);

  // Events that disagree with the task's original plan size are rejected too.
  assert.equal(sink.handle({ ...event(older, 4, "step-completed", "running", { step: 2 }), totalSteps: 4 }), false);
  assert.equal(journal.get(older).totalSteps, 3);
});

test("does not recreate missing tasks from progress events", () => {
  const journal = createTaskJournal({ storage: memoryStorage(), now: () => 400 });
  const sink = createTaskJournalEventSink({ journal });
  assert.equal(sink.handle(event("task-missing-1", 1, "started", "running")), false);
  assert.equal(journal.list().length, 0);
});

test("composes with the existing task manager without changing its execution contract", async () => {
  const journal = createTaskJournal({ storage: memoryStorage(), now: () => 600 });
  const orchestrator = {
    async execute(_plan, { onProgress }) {
      await onProgress({ type: "step-started", step: 1, totalSteps: 1, tool: "test.tool" });
      await onProgress({ type: "step-completed", step: 1, totalSteps: 1, tool: "test.tool" });
      return { status: "completed", completed: 1 };
    }
  };
  const { manager } = createJournaledTaskManager({ orchestrator, journal });
  const started = manager.start({ steps: [{ tool: "test.tool" }] }, { approved: true });
  const finished = await manager.wait(started.id);
  assert.equal(finished.status, "completed");
  assert.equal(journal.get(started.id).status, "completed");
  assert.equal(journal.get(started.id).step, 1);
});

test("validates dependencies and bounds observer memory", () => {
  assert.throws(() => createTaskJournalEventSink(), /task journal/i);
  const journal = createTaskJournal({ storage: memoryStorage(), now: () => 500 });
  const sink = createTaskJournalEventSink({ journal, maxTrackedTasks: 1 });
  assert.equal(sink.handle(event("task-one-1", 1, "created", "queued")), true);
  assert.equal(sink.handle(event("task-two-1", 1, "created", "queued")), true);
  assert.equal(journal.list().length, 2);
});
