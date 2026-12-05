import test from "node:test";
import assert from "node:assert/strict";
import { createToolRegistry } from "../src/tools/tool-registry.js";
import { createAgentOrchestrator } from "../src/agents/agent-orchestrator.js";
import { createTaskManager } from "../src/agents/task-manager.js";

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

function makeManager(orchestrator) {
  const events = [];
  const waiters = new Map();
  const manager = createTaskManager({
    orchestrator,
    onEvent(event) {
      events.push(event);
      const waiter = waiters.get(event.type);
      if (waiter) {
        waiters.delete(event.type);
        waiter.resolve(event);
      }
    }
  });
  return {
    manager,
    events,
    waitFor(type) {
      const prior = events.find(event => event.type === type);
      if (prior) return Promise.resolve(prior);
      const waiter = deferred();
      waiters.set(type, waiter);
      return waiter.promise;
    }
  };
}

test("task plan approval is pending until the user approves it", async () => {
  const registry = createToolRegistry();
  let calls = 0;
  registry.register("test.read", () => ++calls, "Read one item.");
  const orchestrator = createAgentOrchestrator({ registry });
  const { manager } = makeManager(orchestrator);
  const plan = orchestrator.createPlan([{ tool: "test.read" }]);
  const task = manager.start(plan);
  assert.equal(task.status, "waiting-approval");
  assert.equal(manager.get(task.id).pendingApproval.id, "plan");
  assert.equal(calls, 0);
  assert.equal(manager.approve(task.id), true);
  assert.equal((await manager.wait(task.id)).status, "completed");
  assert.equal(calls, 1);
});

test("task pause takes effect at a tool boundary and resume continues the plan", async () => {
  const registry = createToolRegistry();
  const firstStarted = deferred();
  const finishFirst = deferred();
  const calls = [];
  registry.register("test.wait", async () => { calls.push("first"); firstStarted.resolve(); await finishFirst.promise; return true; }, "Wait for one item.");
  registry.register("test.next", () => { calls.push("second"); return true; }, "Run the next item.");
  const agents = createAgentOrchestrator({ registry });
  const { manager, waitFor } = makeManager(agents);
  const task = manager.start(agents.createPlan([{ tool: "test.wait" }, { tool: "test.next" }]), { approved: true });
  await firstStarted.promise;
  assert.equal(manager.pause(task.id).status, "pause-requested");
  const paused = waitFor("paused");
  finishFirst.resolve();
  await paused;
  assert.equal(manager.get(task.id).status, "paused");
  assert.deepEqual(calls, ["first"]);
  manager.resume(task.id);
  assert.equal((await manager.wait(task.id)).status, "completed");
  assert.deepEqual(calls, ["first", "second"]);
});

test("resume before the next checkpoint clears pause-requested status", async () => {
  const registry = createToolRegistry();
  const firstStarted = deferred();
  const finishFirst = deferred();
  const calls = [];
  registry.register("test.wait", async () => {
    calls.push("first");
    firstStarted.resolve();
    await finishFirst.promise;
    return true;
  }, "Wait for one item.");
  registry.register("test.next", () => { calls.push("second"); return true; }, "Run the next item.");
  const agents = createAgentOrchestrator({ registry });
  const { manager, events } = makeManager(agents);
  const task = manager.start(agents.createPlan([{ tool: "test.wait" }, { tool: "test.next" }]), { approved: true });

  await firstStarted.promise;
  assert.equal(manager.pause(task.id).status, "pause-requested");
  assert.equal(manager.resume(task.id).status, "running");
  assert.equal(manager.get(task.id).pauseRequested, false);

  finishFirst.resolve();
  assert.equal((await manager.wait(task.id)).status, "completed");
  assert.deepEqual(calls, ["first", "second"]);
  assert.equal(events.some(event => event.type === "paused"), false);
});

test("resume while awaiting a step approval preserves the approval state", async () => {
  const registry = createToolRegistry();
  let calls = 0;
  registry.register("test.next", () => { calls += 1; return true; }, "Run the next item.");
  const agents = createAgentOrchestrator({ registry });
  const { manager, waitFor } = makeManager(agents);
  const plan = agents.createPlan([
    { type: "approval", id: "confirm", message: "Confirm this step." },
    { tool: "test.next" }
  ]);
  const task = manager.start(plan, { approved: true });

  await waitFor("approval-required");
  assert.equal(manager.get(task.id).status, "waiting-approval");
  assert.equal(manager.pause(task.id).status, "waiting-approval");
  assert.equal(manager.resume(task.id).status, "waiting-approval");
  assert.equal(manager.get(task.id).pauseRequested, false);
  assert.equal(manager.approveStep(task.id, "confirm"), true);

  assert.equal((await manager.wait(task.id)).status, "completed");
  assert.equal(calls, 1);
});

test("task cancellation aborts the active tool and stops later steps", async () => {
  const registry = createToolRegistry();
  const started = deferred();
  let calls = 0;
  registry.register("test.wait", (_input, { signal }) => new Promise((resolve, reject) => {
    calls += 1;
    signal.addEventListener("abort", () => reject(new Error("cancelled")), { once: true });
    started.resolve();
  }), "Wait for one item.");
  registry.register("test.next", () => { calls += 1; }, "Run the next item.");
  const agents = createAgentOrchestrator({ registry });
  const { manager } = makeManager(agents);
  const task = manager.start(agents.createPlan([{ tool: "test.wait" }, { tool: "test.next" }]), { approved: true });
  await started.promise;
  assert.equal(manager.cancel(task.id).status, "cancelling");
  assert.equal((await manager.wait(task.id)).status, "cancelled");
  assert.equal(calls, 1);
});

test("task progress excludes plan inputs and tool results", async () => {
  const registry = createToolRegistry();
  registry.register("test.read", () => "secret-result", "Read one item.");
  const agents = createAgentOrchestrator({ registry });
  const { manager, events } = makeManager(agents);
  const plan = agents.createPlan([{ tool: "test.read", input: { secret: "private-input" } }]);
  const task = manager.start(plan, { approved: true });
  await manager.wait(task.id);
  assert.equal(JSON.stringify(events).includes("private-input"), false);
  assert.equal(JSON.stringify(events).includes("secret-result"), false);
  assert.ok(events.some(event => event.type === "step-completed"));
});

test("cancel while waiting for approval resolves as cancelled", async () => {
  const registry = createToolRegistry();
  let calls = 0;
  registry.register("test.read", () => { calls += 1; }, "Read one item.");
  const agents = createAgentOrchestrator({ registry });
  const { manager } = makeManager(agents);
  const task = manager.start(agents.createPlan([{ tool: "test.read" }]));
  manager.cancel(task.id);
  assert.equal((await manager.wait(task.id)).status, "cancelled");
  assert.equal(calls, 0);
});
