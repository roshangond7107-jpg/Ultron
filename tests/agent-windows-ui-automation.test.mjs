import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { fileURLToPath } from "node:url";
import {
  createUiAutomationActions,
  escapeSendKeysText,
  normalizeKeyboardInput,
  normalizeMouseInput
} from "../agents/windows/src/actions/ui-automation.js";
import { createActionDispatcher } from "../agents/windows/src/actions/dispatcher.js";
import { createWindowsCommandHandlers } from "../agents/windows/src/adapter.js";
import { createApprovalManager, loadActionLevels } from "../agents/windows/src/security/approval-manager.js";

function createFakePowerShellSpawner({ stdout = "{}", exitCode = 0, capture } = {}) {
  return (executable, args, options) => {
    capture?.push({ executable, args, env: options.env, shell: options.shell });
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.kill = () => {};
    process.nextTick(() => {
      child.emit("spawn");
      if (stdout) child.stdout.emit("data", Buffer.from(stdout, "utf8"));
      child.stdout.emit("end");
      child.emit("close", exitCode);
    });
    return child;
  };
}

test("normalizeKeyboardInput validates shortcuts, escapes SendKeys metacharacters, and blocks secrets", () => {
  assert.equal(escapeSendKeysText("hello+(world){1}%"), "hello{+}{(}world{)}{{}1{}}{%}");
  const textInput = normalizeKeyboardInput({ text: "hello world" });
  assert.equal(textInput.kind, "text");
  assert.equal(textInput.sendKeysSequence, "hello world");

  const shortcutInput = normalizeKeyboardInput({ shortcut: "Ctrl + S" });
  assert.equal(shortcutInput.kind, "shortcut");
  assert.equal(shortcutInput.sendKeysSequence, "^s");

  assert.throws(() => normalizeKeyboardInput({ text: "123456" }), { code: "SENSITIVE_CONTENT" });
  assert.throws(() => normalizeKeyboardInput({ text: "otp is 9988" }), { code: "SENSITIVE_CONTENT" });
  assert.throws(() => normalizeKeyboardInput({ text: "line1\nline2" }), { code: "NOT_ALLOWED" });
  assert.throws(() => normalizeKeyboardInput({ shortcut: "Win+R" }), { code: "NOT_ALLOWED" });
  assert.throws(() => normalizeKeyboardInput({ shortcut: "Ctrl+Alt+Delete" }), { code: "NOT_ALLOWED" });
  assert.throws(() => normalizeKeyboardInput({ text: "a", shortcut: "Enter" }), { code: "NOT_ALLOWED" });
});

test("normalizeMouseInput rejects out-of-range coordinates, invalid buttons, and bad scroll deltas", () => {
  assert.deepEqual(normalizeMouseInput({ action: "click", x: 120, y: 240, button: "left" }), {
    action: "click", x: 120, y: 240, button: "left", delta: 0
  });
  assert.deepEqual(normalizeMouseInput({ action: "scroll", x: 50, y: 50, delta: -120 }), {
    action: "scroll", x: 50, y: 50, button: "left", delta: -120
  });
  assert.throws(() => normalizeMouseInput({ action: "click", x: -5, y: 10 }), { code: "NOT_ALLOWED" });
  assert.throws(() => normalizeMouseInput({ action: "click", x: 10, y: 99999 }), { code: "NOT_ALLOWED" });
  assert.throws(() => normalizeMouseInput({ action: "scroll", x: 10, y: 10, delta: 0 }), { code: "NOT_ALLOWED" });
  assert.throws(() => normalizeMouseInput({ action: "drag", x: 10, y: 10 }), { code: "NOT_ALLOWED" });
});

test("UI automation enforces explicit approval, blocked targets, safe env vars, and read-only inspectUi", async () => {
  const captured = [];
  const actions = createUiAutomationActions({
    spawner: createFakePowerShellSpawner({
      capture: captured,
      stdout: JSON.stringify({
        window: { pid: 1042, processName: "notepad", title: "Untitled - Notepad" },
        elements: [{ automationId: "btnSave", name: "Save", controlType: "Button", enabled: true, bounds: { x: 10, y: 20, width: 80, height: 30 } }],
        truncated: false
      })
    })
  });

  const inspected = await actions.inspectUi({ processName: "notepad" });
  assert.equal(inspected.window.pid, 1042);
  assert.equal(inspected.elements[0].name, "Save");
  assert.equal(captured[0].shell, false);
  assert.equal(captured[0].env.ORACLE_TARGET_PROCESS, "notepad");

  await assert.rejects(actions.inspectUi({ processName: "1password" }), { code: "NOT_ALLOWED" });
  await assert.rejects(actions.inspectUi({ processName: "lsass" }), { code: "NOT_ALLOWED" });
  await assert.rejects(actions.uiClickControl({ processName: "notepad", name: "Save" }), { code: "NOT_ALLOWED" });
  await assert.rejects(actions.sendKeys({ processName: "notepad", shortcut: "Ctrl+S" }), { code: "NOT_ALLOWED" });
  await assert.rejects(actions.mouseAction({ processName: "notepad", action: "click", x: 20, y: 20 }), { code: "NOT_ALLOWED" });
});

test("dispatcher, capability broker, adapter, and default approval policy govern UI automation actions", async () => {
  const captured = [];
  const dispatcher = createActionDispatcher({
    spawner: createFakePowerShellSpawner({
      capture: captured,
      stdout: JSON.stringify({
        clicked: true,
        sent: true,
        performed: true,
        action: "click",
        x: 50,
        y: 50,
        button: "left",
        pid: 1042,
        processName: "notepad",
        control: { automationId: "btnSave", name: "Save", controlType: "Button", method: "invoke" }
      })
    })
  });
  const handlers = createWindowsCommandHandlers(dispatcher);
  assert.equal(typeof handlers["windows.inspectUi"], "function");
  assert.equal(typeof handlers["windows.uiClickControl"], "function");
  assert.equal(typeof handlers["windows.sendKeys"], "function");
  assert.equal(typeof handlers["windows.mouseAction"], "function");

  const levels = await loadActionLevels({
    path: fileURLToPath(new URL("../agents/windows/approval-levels.example.json", import.meta.url))
  });
  assert.equal(levels.inspectUi, "ask");
  assert.equal(levels.uiClickControl, "ask");
  assert.equal(levels.sendKeys, "ask");
  assert.equal(levels.mouseAction, "ask");

  const approvalManager = createApprovalManager({
    levels,
    cancelWindowMs: 0,
    dispatch: (action, args) => dispatcher.dispatch(action, args)
  });

  const pendingKeys = await approvalManager.submit("sendKeys", { processName: "notepad", text: "notes" });
  assert.equal(pendingKeys.approvalRequired, true);
  assert.match(pendingKeys.readBack, /Type 5 approved characters/);
  const approved = await approvalManager.approve(pendingKeys.id);
  assert.equal(approved.executed, true);
  assert.equal(approved.result.sent, true);

  dispatcher.broker.revokeScope("ui");
  await assert.rejects(dispatcher.dispatch("inspectUi", { processName: "notepad" }), { code: "BLOCKED" });
  dispatcher.broker.restoreScope("ui");
  const dryClick = await dispatcher.dispatch("mouseAction", { processName: "notepad", x: 10, y: 20, approved: true, dryRun: true });
  assert.equal(dryClick.dryRun, true);
});
