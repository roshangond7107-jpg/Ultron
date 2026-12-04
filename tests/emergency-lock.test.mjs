import test from "node:test";
import assert from "node:assert/strict";
import { createToolRegistry } from "../src/tools/tool-registry.js";
import { createSessionRegistry } from "../src/security/session-registry.js";
import { createEmergencyLock } from "../src/security/emergency-lock.js";
import { createAgentOrchestrator } from "../src/agents/agent-orchestrator.js";
import { runtime } from "../src/runtime/boot.js";

test("one emergency lock disables tools and revokes every active session", async () => {
  const registry = createToolRegistry();
  let calls = 0;
  registry.register("test.read", () => ++calls, "test tool");
  const sessions = createSessionRegistry();
  const firstSession = sessions.open();
  const secondSession = sessions.open();
  const agents = createAgentOrchestrator({ registry });
  const plan = agents.createPlan([{ tool: "test.read" }]);
  const emergencyLock = createEmergencyLock({ registry, sessions });

  const result = emergencyLock.engage();

  assert.deepEqual(result, { locked: true, revokedSessions: 2 });
  assert.equal(emergencyLock.isLocked(), true);
  assert.deepEqual(registry.list(), []);
  assert.equal(sessions.isActive(firstSession), false);
  assert.equal(sessions.isActive(secondSession), false);
  assert.equal(sessions.activeCount(), 0);
  await assert.rejects(registry.invoke("test.read"), /emergency lock/i);
  assert.equal((await agents.execute(plan, { approved: true })).status, "stopped");
  assert.equal(calls, 0);
  assert.throws(() => registry.register("test.new", () => true), /emergency lock/i);
  assert.throws(() => sessions.open(), /emergency lock/i);
});

test("emergency lock is idempotent and cannot be reopened", () => {
  const registry = createToolRegistry();
  const sessions = createSessionRegistry();
  sessions.open();
  const emergencyLock = createEmergencyLock({ registry, sessions });

  const first = emergencyLock.engage();
  const second = emergencyLock.engage();

  assert.deepEqual(second, first);
  assert.equal(second.revokedSessions, 1);
  assert.equal(sessions.activeCount(), 0);
  assert.equal(registry.isLocked(), true);
});

test("runtime exposes a single call that locks tools and revokes its session", async () => {
  const [tool] = runtime.listTools();
  assert.ok(tool);

  const result = runtime.emergencyLock();

  assert.equal(result.locked, true);
  assert.equal(result.revokedSessions, 1);
  assert.equal(runtime.isEmergencyLocked(), true);
  assert.deepEqual(runtime.listTools(), []);
  await assert.rejects(runtime.runTool(tool.name), /emergency lock/i);
  assert.equal((await runtime.ai.ask("hello")).code, "session-revoked");
});
