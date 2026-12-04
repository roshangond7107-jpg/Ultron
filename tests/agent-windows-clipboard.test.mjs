import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import {
  CLIPBOARD_ACTION_METADATA,
  createClipboardActions
} from "../agents/windows/src/actions/clipboard.js";

function fakeSpawner(calls, { output = "", exitCode = 0 } = {}) {
  return (executable, args, options) => {
    calls.push({ executable, args, options });
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.kill = () => { child.killed = true; };
    queueMicrotask(() => {
      child.emit("spawn");
      if (output) child.stdout.emit("data", Buffer.from(output, "utf8"));
      child.emit("close", exitCode);
    });
    return child;
  };
}

test("clipboard read, write and clear all require explicit approval", async () => {
  const calls = [];
  const actions = createClipboardActions({ spawner: fakeSpawner(calls) });
  await assert.rejects(actions.clipboardRead(), { code: "NOT_ALLOWED" });
  await assert.rejects(actions.clipboardWrite("notes"), { code: "NOT_ALLOWED" });
  await assert.rejects(actions.clipboardClear(), { code: "NOT_ALLOWED" });
  assert.equal(calls.length, 0);
});

test("clipboardRead returns approved harmless text without retaining it", async () => {
  const calls = [];
  const actions = createClipboardActions({ spawner: fakeSpawner(calls, { output: "Biology revision notes" }) });
  const result = await actions.clipboardRead({ approved: true });
  assert.deepEqual(result, { read: true, text: "Biology revision notes" });
  assert.equal(calls[0].options.shell, false);
  assert.deepEqual(calls[0].options.stdio, ["ignore", "pipe", "ignore"]);
  assert.ok(calls[0].args.includes("-EncodedCommand"));
  assert.equal(JSON.stringify(actions.metadata).includes("Biology revision notes"), false);
});

test("clipboardRead blocks secret-like and oversized output", async () => {
  const secretCalls = [];
  const secretActions = createClipboardActions({ spawner: fakeSpawner(secretCalls, { output: "OTP: 123456" }) });
  await assert.rejects(secretActions.clipboardRead({ approved: true }), error =>
    error.code === "SENSITIVE_CONTENT" && error.userMessage.includes("sensitive"));

  const longCalls = [];
  const longActions = createClipboardActions({ spawner: fakeSpawner(longCalls, { output: "x".repeat(21) }), maxLength: 20 });
  await assert.rejects(longActions.clipboardRead({ approved: true }), { code: "TOO_LARGE" });
});

test("dry-run clipboard actions have no OS side effects", async () => {
  const calls = [];
  const actions = createClipboardActions({ spawner: fakeSpawner(calls) });
  assert.deepEqual(await actions.clipboardRead({ approved: true, dryRun: true }), { dryRun: true, action: "clipboardRead" });
  assert.deepEqual(await actions.clipboardWrite("notes", { approved: true, dryRun: true }), { dryRun: true, action: "clipboardWrite", length: 5 });
  assert.deepEqual(await actions.clipboardClear({ approved: true, dryRun: true }), { dryRun: true, action: "clipboardClear" });
  assert.equal(calls.length, 0);
});

test("clipboardWrite caps length, blocks secret-like text and never returns the content", async () => {
  const calls = [];
  const actions = createClipboardActions({ spawner: fakeSpawner(calls), maxLength: 20 });
  await assert.rejects(actions.clipboardWrite("x".repeat(21), { approved: true }), { code: "TOO_LARGE" });
  await assert.rejects(actions.clipboardWrite("OTP 123456", { approved: true }), { code: "SENSITIVE_CONTENT" });
  const result = await actions.clipboardWrite("Biology notes", { approved: true });
  assert.deepEqual(result, { written: true });
  assert.equal(calls[0].options.shell, false);
  assert.equal(calls[0].options.env.ORACLE_CLIPBOARD_TEXT, "Biology notes");
  assert.equal(JSON.stringify(result).includes("Biology notes"), false);
});

test("clipboardClear only runs with approval and reports no clipboard contents", async () => {
  const calls = [];
  const actions = createClipboardActions({ spawner: fakeSpawner(calls) });
  const result = await actions.clipboardClear({ approved: true });
  assert.deepEqual(result, { cleared: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.shell, false);
  assert.equal(JSON.stringify(result).includes("text"), false);
});

test("clipboard action metadata marks each handler as approval-gated", () => {
  for (const name of ["clipboardRead", "clipboardWrite", "clipboardClear"]) {
    assert.deepEqual(CLIPBOARD_ACTION_METADATA[name], { approvalRequired: true, enabled: true });
  }
});
