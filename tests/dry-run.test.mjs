import test from "node:test";
import assert from "node:assert/strict";
import { createToolRegistry } from "../src/tools/tool-registry.js";
import { createAgentOrchestrator } from "../src/agents/agent-orchestrator.js";

test("dry-run reports planned effects without running tools or exposing raw input", async () => {
  const registry = createToolRegistry();
  let calls = 0;
  registry.register("notes.create", () => ++calls, "Create a local note.");
  const agents = createAgentOrchestrator({ registry });
  const plan = agents.createPlan([{ tool: "notes.create", input: { title: "biology", secret: "must-not-appear" } }]);

  const result = await agents.execute(plan, { approved: true, dryRun: true });

  assert.deepEqual(result, {
    status: "dry-run",
    completed: 0,
    results: [],
    planned: [{ tool: "notes.create", effect: "Would: Create a local note." }]
  });
  assert.equal(calls, 0);
  assert.equal(JSON.stringify(result).includes("must-not-appear"), false);
});

test("dry-run needs an effect description and fails closed without executing", async () => {
  const registry = createToolRegistry();
  let calls = 0;
  registry.register("opaque.action", () => ++calls);
  const agents = createAgentOrchestrator({ registry });
  const plan = agents.createPlan([{ tool: "opaque.action", input: { data: "private" } }]);

  const result = await agents.execute(plan, { dryRun: true });

  assert.deepEqual(result, {
    status: "dry-run-unavailable",
    completed: 0,
    results: [],
    unavailableSteps: [1]
  });
  assert.equal(calls, 0);
  assert.equal(JSON.stringify(result).includes("private"), false);
});

test("dry-run cannot bypass the emergency lock for an existing plan", async () => {
  const registry = createToolRegistry();
  let calls = 0;
  registry.register("test.write", () => ++calls, "Write one local item.");
  const agents = createAgentOrchestrator({ registry });
  const plan = agents.createPlan([{ tool: "test.write" }]);
  registry.lock();

  const result = await agents.execute(plan, { dryRun: true });

  assert.equal(result.status, "dry-run-unavailable");
  assert.deepEqual(result.unavailableSteps, [1]);
  assert.equal(calls, 0);
});
