import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createClipboardActions, looksLikeSecret, CLIPBOARD_ACTION_METADATA } from "../agents/windows/src/actions/clipboard.js";
import { createActionDispatcher } from "../agents/windows/src/actions/dispatcher.js";

function fakeSpawner(calls) {
  return (executable, args, options) => {
    calls.push({ executable, args, options });
    const child = new EventEmitter();
    queueMicrotask(() => { child.emit("spawn"); child.emit("close", 0); });
    return child;
  };
}

test("secret detector rejects six-digit codes, long digit runs and credential labels", () => {
  for (const value of ["Code 123456", "Account 123456789012", "my password is here", "OTP: 123456"]) {
    assert.equal(looksLikeSecret(value), true);
  }
  assert.equal(looksLikeSecret("Please copy my biology notes"), false);
});

test("clipboardRead is deliberately blocked and never invokes PowerShell", async () => {
  const calls = [];
  const clipboard = createClipboardActions({ spawner: fakeSpawner(calls) });
  await assert.rejects(clipboard.clipboardRead({ approved: true }), { code: "BLOCKED" });
  assert.equal(calls.length, 0);
});

test("clipboardWrite requires approval, enforces length and blocks secret-like text", async () => {
  const calls = [];
  const clipboard = createClipboardActions({ spawner: fakeSpawner(calls), maxLength: 20 });
  await assert.rejects(clipboard.clipboardWrite("notes", {}), { code: "NOT_ALLOWED" });
  await assert.rejects(clipboard.clipboardWrite("x".repeat(21), { approved: true }), { code: "BLOCKED" });
  await assert.rejects(clipboard.clipboardWrite("OTP 123456", { approved: true }), { code: "BLOCKED" });
  assert.equal(calls.length, 0);
});

test("clipboardWrite passes text only through a process environment value and never returns it", async () => {
  const calls = [];
  const clipboard = createClipboardActions({ spawner: fakeSpawner(calls) });
  const result = await clipboard.clipboardWrite("Biology revision notes", { approved: true });
  assert.deepEqual(result, { written: true });
  assert.equal(calls[0].options.shell, false);
  assert.equal(calls[0].options.env.ORACLE_CLIPBOARD_TEXT, "Biology revision notes");
  assert.ok(calls[0].args.includes("-EncodedCommand"));
  assert.equal(JSON.stringify(result).includes("Biology revision notes"), false);
});

test("clipboardClear requires approval and supports dryRun", async () => {
  const calls = [];
  const clipboard = createClipboardActions({ spawner: fakeSpawner(calls) });
  await assert.rejects(clipboard.clipboardClear({}), { code: "NOT_ALLOWED" });
  assert.deepEqual(await clipboard.clipboardClear({ approved: true, dryRun: true }), { dryRun: true, action: "clipboardClear" });
  assert.equal(calls.length, 0);
  assert.deepEqual(await clipboard.clipboardClear({ approved: true }), { cleared: true });
  assert.equal(calls.length, 1);
});

test("clipboard action metadata marks approval requirements and disabled reading", () => {
  assert.equal(CLIPBOARD_ACTION_METADATA.clipboardRead.approvalRequired, true);
  assert.equal(CLIPBOARD_ACTION_METADATA.clipboardRead.enabled, false);
  assert.equal(CLIPBOARD_ACTION_METADATA.clipboardWrite.approvalRequired, true);
});

test("central dispatcher exposes clipboard methods with approval checks", async () => {
  const calls = [];
  const dispatcher = createActionDispatcher({ spawner: fakeSpawner(calls), approvedFolders: [] });
  await assert.rejects(dispatcher.dispatch("clipboardRead", { approved: true }), { code: "BLOCKED" });
  const result = await dispatcher.dispatch("clipboardWrite", { text: "class notes", approved: true, dryRun: true });
  assert.equal(result.dryRun, true);
  assert.equal(calls.length, 0);
});
