import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFile } from "node:fs/promises";
import { createApprovalManager } from "../agents/windows/src/security/approval-manager.js";
import { createActionDispatcher } from "../agents/windows/src/actions/dispatcher.js";
import { createAgentServer, installGracefulShutdown } from "../agents/windows/src/server.js";

test("approval queue remains bounded after many completed requests", async () => {
  const manager = createApprovalManager({
    levels: { openApp: "ask" },
    maxQueueEntries: 10,
    dispatch: async () => "ok"
  });
  for (let index = 0; index < 50; index += 1) {
    const request = await manager.submit("openApp", { id: "notepad" });
    manager.deny(request.id);
  }
  assert.ok(manager.queueSize() <= 10);
  assert.equal(manager.listPending().length, 0);
});

test("emergency stop refuses every dispatcher action", async () => {
  const dispatcher = createActionDispatcher({ isEmergencyStopped: async () => true });
  await assert.rejects(dispatcher.dispatch("openApp", { id: "notepad" }), { code: "BLOCKED" });
  await assert.rejects(dispatcher.dispatch("clipboardClear", { approved: true }), { code: "BLOCKED" });
});

test("status route returns counts only and requires authentication", async () => {
  const token = "e".repeat(64);
  const approvalManager = createApprovalManager({ levels: {}, dispatch: async () => null });
  const server = createAgentServer({ token, approvalManager });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await fetch(base + "/status")).status, 401);
    const response = await fetch(base + "/status", { headers: { authorization: "Bearer " + token } });
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.deepEqual(payload.data, { pending: 0, approvedWaiting: 0, executed: 0, denied: 0, cancelled: 0, expired: 0, failed: 0 });
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test("graceful shutdown handles SIGINT and SIGTERM once", () => {
  const processObject = new EventEmitter();
  let closes = 0;
  const server = { close(callback) { closes += 1; callback(); } };
  const remove = installGracefulShutdown(server, processObject);
  processObject.emit("SIGINT");
  processObject.emit("SIGTERM");
  assert.equal(closes, 1);
  assert.equal(processObject.exitCode, 0);
  remove();
});

test("idle helper source contains no interval polling loop", async () => {
  const source = await readFile(new URL("../agents/windows/src/server.js", import.meta.url), "utf8");
  const approval = await readFile(new URL("../agents/windows/src/security/approval-manager.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /setInterval\s*\(/);
  assert.doesNotMatch(approval, /setInterval\s*\(/);
});
