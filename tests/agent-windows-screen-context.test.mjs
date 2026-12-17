import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { fileURLToPath } from "node:url";
import { createScreenContextActions } from "../agents/windows/src/actions/screen-context.js";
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

test("screenContext enforces explicit approval, approved paths, blocked apps, and secret redaction", async () => {
  const captured = [];
  const actions = createScreenContextActions({
    approvedFolders: ["C:\\Safe"],
    realpath: async p => p,
    spawner: createFakePowerShellSpawner({
      capture: captured,
      stdout: JSON.stringify({
        localOnly: true,
        window: { pid: 222, processName: "notepad", title: "Study Notes - Notepad", bounds: { left: 0, top: 0, width: 800, height: 600 } },
        visibleText: [
          { controlType: "Document", text: "Chapter 3 notes" },
          { controlType: "Text", text: "Your OTP 123456" }
        ],
        ocrText: "Cell biology diagram notes",
        ocrEngineAvailable: true
      })
    })
  });

  await assert.rejects(actions.screenContext({ processName: "notepad" }), { code: "NOT_ALLOWED" });
  await assert.rejects(actions.screenContext({ imagePath: "C:\\Windows\\secret.png", approved: true }), { code: "NOT_ALLOWED" });
  await assert.rejects(actions.screenContext({ processName: "1password", approved: true }), { code: "NOT_ALLOWED" });

  const dry = await actions.screenContext({ imagePath: "C:\\Safe\\page.png", approved: true, dryRun: true });
  assert.equal(dry.dryRun, true);
  assert.equal(dry.localOnly, true);
  assert.equal(dry.target.imagePath, "C:\\Safe\\page.png");

  const ctx = await actions.screenContext({ processName: "notepad", approved: true });
  assert.equal(ctx.localOnly, true);
  assert.equal(ctx.window.processName, "notepad");
  assert.deepEqual(ctx.visibleText, [{ controlType: "Document", text: "Chapter 3 notes" }]);
  assert.equal(ctx.ocrText, "Cell biology diagram notes");
  assert.equal(ctx.ocrRedacted, false);
  assert.equal(captured[0].shell, false);

  const redactedActions = createScreenContextActions({
    approvedFolders: ["C:\\Safe"],
    realpath: async p => p,
    spawner: createFakePowerShellSpawner({
      stdout: JSON.stringify({
        localOnly: true,
        window: { pid: 222, processName: "notepad", title: "Notes" },
        visibleText: [],
        ocrText: "passcode is 654321",
        ocrEngineAvailable: true
      })
    })
  });
  const redacted = await redactedActions.screenContext({ processName: "notepad", approved: true });
  assert.equal(redacted.ocrText, "");
  assert.equal(redacted.ocrRedacted, true);
});

test("screenContext integrates with dispatcher capability scope, adapter, and approval policy", async () => {
  const dispatcher = createActionDispatcher({
    approvedFolders: ["C:\\Safe"],
    realpath: async p => p,
    spawner: createFakePowerShellSpawner({
      stdout: JSON.stringify({
        localOnly: true,
        window: { pid: 333, processName: "msedge", title: "Docs" },
        visibleText: [{ controlType: "Text", text: "Local Docs" }],
        ocrText: "",
        ocrEngineAvailable: false
      })
    })
  });
  const handlers = createWindowsCommandHandlers(dispatcher);
  assert.equal(typeof handlers["windows.screenContext"], "function");

  const levels = await loadActionLevels({
    path: fileURLToPath(new URL("../agents/windows/approval-levels.example.json", import.meta.url))
  });
  assert.equal(levels.screenContext, "ask");

  const approvalManager = createApprovalManager({
    levels,
    cancelWindowMs: 0,
    dispatch: (action, args) => dispatcher.dispatch(action, args)
  });
  const pending = await approvalManager.submit("screenContext", { processName: "msedge" });
  assert.equal(pending.approvalRequired, true);
  assert.match(pending.readBack, /Inspect local screen text\/OCR/);
  const result = await approvalManager.approve(pending.id);
  assert.equal(result.executed, true);
  assert.equal(result.result.localOnly, true);

  dispatcher.broker.revokeScope("screen");
  await assert.rejects(dispatcher.dispatch("screenContext", { processName: "msedge", approved: true }), { code: "BLOCKED" });
});
