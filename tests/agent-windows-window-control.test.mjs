import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { fileURLToPath } from "node:url";
import { createWindowControlActions, WINDOW_CONTROL_METADATA } from "../agents/windows/src/actions/window-control.js";
import { createActionDispatcher } from "../agents/windows/src/actions/dispatcher.js";
import { createWindowsCommandHandlers } from "../agents/windows/src/adapter.js";
import { createApprovalManager, loadActionLevels } from "../agents/windows/src/security/approval-manager.js";

function fakeSpawner(calls, { stdoutText = "", exitCode = 0 } = {}) {
  return (executable, args, options) => {
    calls.push({ executable, args, options });
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    queueMicrotask(() => {
      child.emit("spawn");
      if (options.stdio?.[1] === "pipe" && stdoutText) {
        child.stdout.emit("data", Buffer.from(stdoutText, "utf8"));
      }
      child.emit("close", exitCode);
    });
    return child;
  };
}

test("listWindows discovers open non-blocked windows, filters by query, and supports dryRun", async () => {
  const calls = [];
  const rawWindows = JSON.stringify([
    { pid: 101, processName: "notepad", title: "Biology Notes - Notepad" },
    { pid: 202, processName: "bitwarden", title: "Bitwarden Vault" },
    { pid: 303, processName: "msedge", title: "NCERT Chapter 4" }
  ]);
  const controls = createWindowControlActions({ spawner: fakeSpawner(calls, { stdoutText: rawWindows }), maxWindows: 10 });

  assert.deepEqual(await controls.listWindows({ query: "note", dryRun: true }), {
    dryRun: true,
    action: "listWindows",
    query: "note",
    limit: 10
  });
  assert.equal(calls.length, 0);

  const filtered = await controls.listWindows({ query: "ncert" });
  assert.deepEqual(filtered, {
    windows: [{ pid: 303, processName: "msedge", title: "NCERT Chapter 4" }],
    truncated: false
  });
  assert.equal(calls[0].options.shell, false);
  assert.ok(calls[0].args.includes("-EncodedCommand"));

  const allAllowed = await controls.listWindows();
  assert.equal(allAllowed.windows.length, 2);
  assert.equal(allAllowed.windows.some(w => w.processName === "bitwarden"), false);
});

test("focusWindow passes target safely through env vars, blocks sensitive names, and maps missing windows to NOT_FOUND", async () => {
  const calls = [];
  const controls = createWindowControlActions({
    spawner: fakeSpawner(calls, {
      stdoutText: JSON.stringify({ pid: 101, processName: "notepad", title: "Notes.txt", focused: true })
    })
  });

  await assert.rejects(controls.focusWindow({ processName: "bitwarden" }), { code: "NOT_ALLOWED" });
  await assert.rejects(controls.focusWindow({ processName: "lsass" }), { code: "NOT_ALLOWED" });
  await assert.rejects(controls.focusWindow({}), { code: "NOT_ALLOWED" });
  assert.deepEqual(await controls.focusWindow({ pid: 101, dryRun: true }), {
    dryRun: true,
    action: "focusWindow",
    target: { pid: 101, processName: "", title: "" }
  });
  assert.equal(calls.length, 0);

  const result = await controls.focusWindow({ processName: "notepad", title: "Notes" });
  assert.deepEqual(result, { focused: true, pid: 101, processName: "notepad", title: "Notes.txt" });
  assert.equal(calls[0].options.shell, false);
  assert.equal(calls[0].options.env.ORACLE_TARGET_PROCESS, "notepad");
  assert.equal(calls[0].options.env.ORACLE_TARGET_TITLE, "Notes");

  const missingCalls = [];
  const missingControls = createWindowControlActions({ spawner: fakeSpawner(missingCalls, { exitCode: 2 }) });
  await assert.rejects(missingControls.focusWindow({ pid: 99999 }), { code: "NOT_FOUND" });
});

test("closeWindow requires explicit approval and triggers graceful close only", async () => {
  const calls = [];
  const controls = createWindowControlActions({
    spawner: fakeSpawner(calls, {
      stdoutText: JSON.stringify({ pid: 404, processName: "notepad", title: "Draft.txt", closeRequested: true })
    })
  });

  await assert.rejects(controls.closeWindow({ pid: 404 }), { code: "NOT_ALLOWED" });
  await assert.rejects(controls.closeWindow({ processName: "1password", approved: true }), { code: "NOT_ALLOWED" });
  assert.deepEqual(await controls.closeWindow({ pid: 404, approved: true, dryRun: true }), {
    dryRun: true,
    action: "closeWindow",
    target: { pid: 404, processName: "", title: "" },
    gracefulOnly: true
  });
  assert.equal(calls.length, 0);

  const closed = await controls.closeWindow({ pid: 404, approved: true });
  assert.deepEqual(closed, {
    closeRequested: true,
    graceful: true,
    pid: 404,
    processName: "notepad",
    title: "Draft.txt"
  });
  assert.equal(WINDOW_CONTROL_METADATA.closeWindow.gracefulOnly, true);
  assert.equal(WINDOW_CONTROL_METADATA.closeWindow.approvalRequired, true);
});

test("dispatcher, adapter, and default approval levels support listWindows, focusWindow, and approved closeWindow", async () => {
  const calls = [];
  const dispatcher = createActionDispatcher({
    approvedFolders: [],
    spawner: fakeSpawner(calls, {
      stdoutText: JSON.stringify({ pid: 505, processName: "notepad", title: "Plan.txt", closeRequested: true })
    })
  });
  const handlers = createWindowsCommandHandlers(dispatcher);
  assert.deepEqual(await handlers["windows.listWindows"]({ dryRun: true }), {
    dryRun: true,
    action: "listWindows",
    query: "",
    limit: 50
  });
  await assert.rejects(dispatcher.dispatch("closeWindow", { pid: 505 }), { code: "NOT_ALLOWED" });

  const levels = await loadActionLevels({
    path: fileURLToPath(new URL("../agents/windows/approval-levels.example.json", import.meta.url))
  });
  assert.equal(levels.listWindows, "ask");
  assert.equal(levels.focusWindow, "ask");
  assert.equal(levels.closeWindow, "ask");

  const manager = createApprovalManager({
    levels,
    dispatch: (action, args) => dispatcher.dispatch(action, args),
    cancelWindowMs: 0
  });
  const submitted = await manager.submit("closeWindow", { pid: 505, processName: "notepad" });
  assert.equal(submitted.approvalRequired, true);
  assert.match(submitted.readBack, /Close window notepad gently/);

  const approved = await manager.approve(submitted.id);
  assert.equal(approved.executed, true);
  assert.equal(approved.result.graceful, true);
  assert.equal(approved.result.closeRequested, true);
});
