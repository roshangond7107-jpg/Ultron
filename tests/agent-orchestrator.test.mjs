import test from "node:test";
import assert from "node:assert/strict";
import { createToolRegistry } from "../src/tools/tool-registry.js";
import { createAgentOrchestrator } from "../src/agents/agent-orchestrator.js";
import { PERMISSION_LEVELS } from "../src/security/permissions.js";

test("requires explicit approval before any tool executes", async () => {
  const registry = createToolRegistry();
  let calls = 0;
  registry.register({ name: "test.read", handler: () => ++calls, description: "test tool", permissionLevel: PERMISSION_LEVELS.ASK_FIRST });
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
  registry.register({ name: "test.read", handler: () => true, permissionLevel: PERMISSION_LEVELS.ASK_FIRST });
  const agents = createAgentOrchestrator({ registry, maxSteps: 2 });
  assert.throws(() => agents.createPlan([{ tool: "system.shell" }]), /unregistered/);
  assert.throws(() => agents.createPlan([{ tool: "test.read" }, { tool: "test.read" }, { tool: "test.read" }]), /between/);
});

test("a blocked permission prevents an approved agent plan from reporting completion", async () => {
  const registry = createToolRegistry();
  let calls = 0;
  registry.register({ name: "bank.transfer", handler: () => ++calls, permissionLevel: PERMISSION_LEVELS.ALLOWED });
  const agents = createAgentOrchestrator({ registry });
  const result = await agents.execute(agents.createPlan([{ tool: "bank.transfer" }]), { approved: true });
  assert.equal(result.status, "stopped");
  assert.equal(result.results[0].error, "blocked");
  assert.equal(calls, 0);
});
