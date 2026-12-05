import test from "node:test";
import assert from "node:assert/strict";
import { runtime } from "../src/runtime/boot.js";

test("runtime boot module loads and exposes its allow-listed tools", () => {
  assert.equal(runtime.version, "0.8.0");
  const names = runtime.listTools().map(tool => tool.name);
  assert.deepEqual(names, [
    "runtime.capabilities",
    "device.camera-frame",
    "device.notification-permission"
  ]);
  assert.equal(typeof runtime.tasks.start, "function");
  assert.equal(typeof runtime.tasks.pause, "function");
  assert.equal(typeof runtime.tasks.resume, "function");
  assert.equal(typeof runtime.tasks.cancel, "function");
  assert.equal(typeof runtime.tasks.approveStep, "function");
  assert.equal(typeof runtime.tasks.history, "function");
  assert.equal(typeof runtime.tasks.historyHealth, "function");
  assert.equal(typeof runtime.tasks.clearHistory, "function");
  assert.equal(typeof runtime.windows.connect, "function");
  assert.equal(typeof runtime.windows.submit, "function");
  assert.equal(typeof runtime.windows.approve, "function");
});

test("ORACLE emergency lock blocks Windows actions and approvals", async () => {
  runtime.emergencyLock();
  assert.equal(runtime.isEmergencyLocked(), true);
  const action = await runtime.windows.submit("openApp", { id: "notepad" });
  const approval = await runtime.windows.approve("pending-1");
  assert.equal(action.code, "EMERGENCY_LOCKED");
  assert.equal(approval.code, "EMERGENCY_LOCKED");
});
