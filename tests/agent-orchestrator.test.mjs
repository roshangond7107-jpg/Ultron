import test from "node:test";
import assert from "node:assert/strict";
import { createToolRegistry } from "../src/tools/tool-registry.js";
import { createAgentOrchestrator } from "../src/agents/agent-orchestrator.js";

test("requires explicit approval before any tool executes", async () => {
  const registry = createToolRegistry();
  let calls = 0;
  registry.register("test.read", () => ++calls, "test tool");
  const agents = createAgentOrchestrator({ registry });
  const plan = agents.createPlan([{ tool: "test.read" }]);
  const blocked = await agents.execute(plan);
  assert.equal(blocked.status, "approval-required");
  assert.equal(calls, 0);
  const done = await agents.execute(plan, { approved: true });
  assert.equal(done.status, "completed");
  assert.equal(calls, 1);
});

test("rejects unregistered tools and oversized plans", () => {
  const registry = createToolRegistry();
  registry.register("test.read", () => true);
  const agents = createAgentOrchestrator({ registry, maxSteps: 2 });
  assert.throws(() => agents.createPlan([{ tool: "system.shell" }]), /unregistered/);
  assert.throws(() => agents.createPlan([{ tool: "test.read" }, { tool: "test.read" }, { tool: "test.read" }]), /between/);
});

test("approval steps pause execution until explicitly confirmed", async () => {
  const registry = createToolRegistry();
  const calls = [];
  registry.register("test.read", input => { calls.push("read:" + input.value); return "read"; }, "Read one item.");
  registry.register("test.send", () => { calls.push("send"); return "sent"; }, "Send one item.");
  const agents = createAgentOrchestrator({ registry });
  const plan = agents.createPlan([
    { tool: "test.read", input: { value: "ok", secret: "private" } },
    { type: "approval", id: "confirm-send", message: "Confirm the send." },
    { tool: "test.send" }
  ]);
  let release;
  let reachedApproval;
  const approvalReached = new Promise(resolve => { reachedApproval = resolve; });
  const progress = [];
  const completion = agents.execute(plan, {
    approved: true,
    requestApproval: request => {
      assert.deepEqual(request, { id: "confirm-send", message: "Confirm the send.", step: 2, totalSteps: 3 });
      reachedApproval();
      return new Promise(resolve => { release = resolve; });
    },
    onProgress: event => progress.push(event)
  });

  await approvalReached;
  assert.deepEqual(calls, ["read:ok"]);
  assert.equal(progress.some(event => JSON.stringify(event).includes("private")), false);
  release(true);
  const result = await completion;
  assert.equal(result.status, "completed");
  assert.deepEqual(calls, ["read:ok", "send"]);
});

test("approval step denial prevents later tools from running", async () => {
  const registry = createToolRegistry();
  let calls = 0;
  registry.register("test.write", () => { calls += 1; }, "Write one item.");
  const agents = createAgentOrchestrator({ registry });
  const plan = agents.createPlan([{ type: "approval", id: "confirm-write" }, { tool: "test.write" }]);
  const result = await agents.execute(plan, { approved: true, requestApproval: async () => false });
  assert.equal(result.status, "denied");
  assert.equal(calls, 0);
});

test("task cancellation signal reaches the registered tool handler", async () => {
  const registry = createToolRegistry();
  const controller = new AbortController();
  let receivedSignal;
  registry.register("test.signal", (_input, options) => { receivedSignal = options.signal; return "ok"; }, "Observe the task cancellation signal.");
  const agents = createAgentOrchestrator({ registry });
  const plan = agents.createPlan([{ tool: "test.signal" }]);
  const result = await agents.execute(plan, { approved: true, signal: controller.signal });
  assert.equal(result.status, "completed");
  assert.equal(receivedSignal, controller.signal);
});
