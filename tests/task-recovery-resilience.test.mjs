import test from "node:test";
import assert from "node:assert/strict";
import { createToolRegistry } from "../src/tools/tool-registry.js";
import { createAgentOrchestrator } from "../src/agents/agent-orchestrator.js";
import { createTaskManager } from "../src/agents/task-manager.js";
import { createTaskJournal } from "../src/agents/task-journal.js";
import { acknowledgeInterruptedTasks, buildRecoveryReport } from "../src/agents/task-recovery.js";

function memoryStorage() {
  let raw = null;
  return {
    getItem() { return raw; },
    setItem(_k, v) { raw = v; },
    removeItem() { raw = null; }
  };
}

test("orchestrator enforces bounded retries, result verification, and idempotency keys", async () => {
  const registry = createToolRegistry();
  let flakyAttempts = 0;
  let verifyAttempts = 0;
  let sideEffectCalls = 0;

  registry.register("test.flaky", () => {
    flakyAttempts += 1;
    if (flakyAttempts < 3) throw new Error("transient failure");
    return { status: "ready" };
  }, "Transient tool.");

  registry.register("test.unverified", () => {
    verifyAttempts += 1;
    return { verified: false };
  }, "Unverified tool.");

  registry.register("test.sideeffect", () => {
    sideEffectCalls += 1;
    return { written: true };
  }, "Idempotent step.");

  const orchestrator = createAgentOrchestrator({ registry });
  const events = [];
  const retryPlan = orchestrator.createPlan([
    { tool: "test.sideeffect", idempotencyKey: "write-doc-1" },
    { tool: "test.flaky", maxRetries: 2, retryDelayMs: 0, verify: ({ result }) => result?.status === "ready" }
  ]);
  const res = await orchestrator.execute(retryPlan, {
    approved: true,
    completedKeys: ["write-doc-1"],
    onProgress: e => events.push(e)
  });

  assert.equal(res.status, "completed");
  assert.equal(sideEffectCalls, 0);
  assert.equal(res.results[0].skippedDuplicate, true);
  assert.equal(flakyAttempts, 3);
  assert.equal(events.filter(e => e.type === "step-retrying").length, 2);

  const failVerifyPlan = orchestrator.createPlan([
    { tool: "test.unverified", maxRetries: 1, verify: ({ result }) => result?.verified === true }
  ]);
  const bad = await orchestrator.execute(failVerifyPlan, { approved: true });
  assert.equal(bad.status, "stopped");
  assert.equal(verifyAttempts, 2);
  assert.equal(bad.results[0].ok, false);
  assert.equal(bad.results[0].error, "Step verification failed.");

  assert.throws(() => orchestrator.createPlan([{ tool: "test.flaky", maxRetries: 9 }]), /maxRetries/);
});

test("task manager prevents duplicate tasks by idempotencyKey while allowing retry after failures", async () => {
  const registry = createToolRegistry();
  let runs = 0;
  let shouldFail = false;
  registry.register("test.work", () => {
    runs += 1;
    if (shouldFail) throw new Error("boom");
    return "done";
  }, "Work item.");
  const orchestrator = createAgentOrchestrator({ registry });
  const manager = createTaskManager({ orchestrator });
  const plan = orchestrator.createPlan([{ tool: "test.work" }]);

  const first = manager.start(plan, { approved: true, idempotencyKey: "job-42" });
  const dup = manager.start(plan, { approved: true, idempotencyKey: "job-42" });
  assert.equal(dup.id, first.id);
  assert.equal(dup.deduplicated, true);
  assert.equal((await manager.wait(first.id)).status, "completed");
  assert.equal(runs, 1);

  shouldFail = true;
  const failed = manager.start(plan, { approved: true, idempotencyKey: "job-retry" });
  assert.equal((await manager.wait(failed.id)).status, "failed");
  shouldFail = false;
  const retried = manager.start(plan, { approved: true, idempotencyKey: "job-retry" });
  assert.notEqual(retried.id, failed.id);
  assert.equal((await manager.wait(retried.id)).status, "completed");
});

test("recoveryReport and acknowledgeInterruptedTasks summarize interrupted work cleanly without auto-resuming", () => {
  let time = 1000;
  const storage = memoryStorage();
  const initialJournal = createTaskJournal({ storage, now: () => ++time });
  initialJournal.create({ id: "task-int-1", totalSteps: 4 });
  initialJournal.update("task-int-1", { status: "running", step: 2 });
  initialJournal.create({ id: "task-ok-1", totalSteps: 1 });
  initialJournal.update("task-ok-1", { status: "running", step: 1 });
  initialJournal.update("task-ok-1", { status: "completed" });

  const restartedJournal = createTaskJournal({ storage, now: () => ++time });
  assert.equal(restartedJournal.recoverInterrupted(), 1);

  const report = buildRecoveryReport({
    journal: restartedJournal,
    activeTasks: [{ status: "waiting-approval" }],
    now: () => Date.UTC(2026, 11, 17, 15, 0, 0)
  });
  assert.equal(report.needsAttention, true);
  assert.equal(report.counts.interrupted, 1);
  assert.equal(report.counts.completed, 1);
  assert.equal(report.counts.waitingApproval, 1);
  assert.equal(report.interruptedTasks[0].id, "task-int-1");
  assert.equal(report.interruptedTasks[0].step, 2);

  assert.equal(acknowledgeInterruptedTasks({ journal: restartedJournal }), 1);
  const cleared = buildRecoveryReport({ journal: restartedJournal });
  assert.equal(cleared.needsAttention, false);
  assert.equal(cleared.counts.interrupted, 0);
  assert.equal(cleared.counts.cancelled, 1);
});
