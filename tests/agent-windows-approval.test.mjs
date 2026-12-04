import test from "node:test";
import assert from "node:assert/strict";
import { createApprovalManager, validateActionLevels, buildReadBack } from "../agents/windows/src/security/approval-manager.js";

const levels = { openApp: "ask", openFolder: "ask", takeScreenshot: "ask", clipboardRead: "ask", clipboardWrite: "ask", openFile: "allow" };

test("action levels validate allow, ask and blocked with deny-by-default for unknown actions", async () => {
  assert.deepEqual(validateActionLevels(levels), levels);
  assert.throws(() => validateActionLevels({ openApp: "sometimes" }), /allow, ask, or blocked/);
  const calls = [];
  const manager = createApprovalManager({ levels, dispatch: async (action, args) => { calls.push({ action, args }); return "done"; } });
  await assert.rejects(manager.submit("unknown", {}), { code: "BLOCKED" });
  assert.deepEqual(await manager.submit("openFile", { path: "C:\\Safe\\notes.txt" }), { executed: true, result: "done" });
  assert.equal(calls.length, 1);
});

test("ask actions create unique in-memory approval requests with plain-language read-back", async () => {
  let n = 0;
  const manager = createApprovalManager({ levels, dispatch: async () => "done", randomUUID: () => `id-${++n}` });
  const first = await manager.submit("openFolder", { path: "C:\\Safe\\Notes" });
  const second = await manager.submit("openApp", { id: "notepad" });
  assert.notEqual(first.id, second.id);
  assert.equal(first.readBack, "Open folder Notes");
  assert.equal(manager.listPending().length, 2);
});

test("approval waits through the cancel window before execution", async () => {
  const calls = [];
  const manager = createApprovalManager({ levels, cancelWindowMs: 0, dispatch: async (action, args) => { calls.push({ action, args }); return "opened"; } });
  const request = await manager.submit("takeScreenshot", {});
  const result = await manager.approve(request.id);
  assert.deepEqual(result, { executed: true, result: "opened" });
  assert.equal(calls[0].args.approved, true);
});

test("clipboardRead executes only after approval and passes the approval flag", async () => {
  const calls = [];
  const manager = createApprovalManager({
    levels: { clipboardRead: "ask" },
    cancelWindowMs: 0,
    dispatch: async (action, args) => {
      calls.push({ action, args });
      return { text: "harmless class notes" };
    }
  });
  const request = await manager.submit("clipboardRead", {});
  assert.equal(request.approvalRequired, true);
  assert.equal(request.readBack, "Read clipboard contents");
  assert.equal(calls.length, 0);
  const result = await manager.approve(request.id);
  assert.deepEqual(result, { executed: true, result: { text: "harmless class notes" } });
  assert.deepEqual(calls, [{ action: "clipboardRead", args: { approved: true } }]);
});

test("deny cancels pending requests and prevents execution", async () => {
  const calls = [];
  const manager = createApprovalManager({ levels, dispatch: async action => { calls.push(action); } });
  const request = await manager.submit("openApp", { id: "notepad" });
  assert.deepEqual(manager.deny(request.id), { ok: true, status: "denied" });
  await assert.rejects(manager.approve(request.id), { code: "NOT_ALLOWED" });
  assert.equal(calls.length, 0);
});

test("approved action can be cancelled during the cancel window", async () => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const calls = [];
  const manager = createApprovalManager({ levels, cancelWindowMs: 10, delay: () => gate, dispatch: async action => { calls.push(action); } });
  const request = await manager.submit("openApp", { id: "notepad" });
  const approving = manager.approve(request.id);
  await Promise.resolve();
  assert.deepEqual(manager.deny(request.id), { ok: true, status: "cancelled" });
  release();
  assert.deepEqual(await approving, { executed: false, status: "cancelled" });
  assert.equal(calls.length, 0);
});

test("expired requests cannot be approved", async () => {
  let now = 1000;
  const manager = createApprovalManager({ levels, ttlMs: 1000, now: () => now, dispatch: async () => "done" });
  const request = await manager.submit("openApp", { id: "notepad" });
  now += 1001;
  await assert.rejects(manager.approve(request.id), { code: "EXPIRED" });
  assert.equal(manager.listPending().length, 0);
});

test("blocked actions can never enter the approval queue or be approved", async () => {
  const manager = createApprovalManager({ levels: { clipboardRead: "blocked" }, dispatch: async () => "done" });
  await assert.rejects(manager.submit("clipboardRead", {}), { code: "BLOCKED" });
  assert.equal(manager.listPending().length, 0);
});

test("read-back strings do not reveal clipboard contents", () => {
  assert.equal(buildReadBack("clipboardWrite", { text: "private text" }), "Copy approved text to the clipboard");
  assert.equal(buildReadBack("takeScreenshot"), "Capture a screenshot of the primary display");
});

test("secret-like clipboard text is rejected before entering the approval queue", async () => {
  const manager = createApprovalManager({ levels: { clipboardWrite: "ask" }, dispatch: async () => "never" });
  await assert.rejects(manager.submit("clipboardWrite", { text: "OTP 123456" }), { code: "BLOCKED" });
  assert.equal(manager.listPending().length, 0);
});
