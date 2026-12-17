import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { fileURLToPath } from "node:url";
import {
  createSystemControlActions,
  normalizeAudioInput,
  normalizeNotificationInput,
  normalizeUserSettingsQuery
} from "../agents/windows/src/actions/system-controls.js";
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

test("notification, audio, and user-settings validators block secrets and out-of-range inputs", () => {
  assert.deepEqual(
    normalizeNotificationInput({ title: "ORACLE", body: "Study timer finished", level: "info" }),
    { title: "ORACLE", body: "Study timer finished", level: "info" }
  );
  assert.throws(() => normalizeNotificationInput({ title: "ORACLE", body: "Your OTP 123456" }), { code: "SENSITIVE_CONTENT" });
  assert.throws(() => normalizeNotificationInput({ title: "ORACLE", body: "x".repeat(300) }), { code: "TOO_LARGE" });
  assert.throws(() => normalizeNotificationInput({ title: "ORACLE", body: "ok", level: "critical" }), { code: "NOT_ALLOWED" });

  assert.deepEqual(normalizeAudioInput({ action: "set", level: 45 }), { action: "set", level: 45 });
  assert.throws(() => normalizeAudioInput({ action: "set", level: 105 }), { code: "NOT_ALLOWED" });
  assert.throws(() => normalizeAudioInput({ action: "boost" }), { code: "NOT_ALLOWED" });

  assert.deepEqual(normalizeUserSettingsQuery({ setting: "theme" }), { setting: "theme" });
  assert.throws(() => normalizeUserSettingsQuery({ setting: "bitlocker" }), { code: "NOT_ALLOWED" });
});

test("system-controls actions enforce explicit approval on mutations and allow read-only get operations", async () => {
  const captured = [];
  const actions = createSystemControlActions({
    spawner: createFakePowerShellSpawner({
      capture: captured,
      stdout: JSON.stringify({
        sent: true,
        title: "ORACLE",
        level: "info",
        action: "get",
        volumePercent: 40,
        muted: false,
        scope: "all",
        theme: { appsTheme: "dark", systemTheme: "dark", highContrast: false }
      })
    })
  });

  await assert.rejects(actions.sendNotification({ title: "ORACLE", body: "Done" }), { code: "NOT_ALLOWED" });
  await assert.rejects(actions.audioControl({ action: "set", level: 30 }), { code: "NOT_ALLOWED" });
  await assert.rejects(actions.audioControl({ action: "mute" }), { code: "NOT_ALLOWED" });

  const audioGet = await actions.audioControl({ action: "get" });
  assert.equal(audioGet.volumePercent, 40);
  assert.equal(audioGet.muted, false);
  assert.equal(captured[0].shell, false);
  assert.equal(captured[0].env.ORACLE_AUDIO_ACTION, "get");

  const settings = await actions.getUserSettings({ setting: "all" });
  assert.equal(settings.theme.appsTheme, "dark");

  const notified = await actions.sendNotification({ title: "ORACLE", body: "Backup complete", approved: true });
  assert.equal(notified.sent, true);
  assert.equal(captured[2].env.ORACLE_NOTIFY_BODY, "Backup complete");
});

test("dispatcher, capability broker, adapter, and approval manager enforce policy for W-017", async () => {
  const dispatcher = createActionDispatcher({
    spawner: createFakePowerShellSpawner({
      stdout: JSON.stringify({ sent: true, action: "mute", volumePercent: 40, muted: true })
    })
  });
  const handlers = createWindowsCommandHandlers(dispatcher);
  assert.equal(typeof handlers["windows.sendNotification"], "function");
  assert.equal(typeof handlers["windows.audioControl"], "function");
  assert.equal(typeof handlers["windows.getUserSettings"], "function");

  const levels = await loadActionLevels({
    path: fileURLToPath(new URL("../agents/windows/approval-levels.example.json", import.meta.url))
  });
  assert.equal(levels.sendNotification, "ask");
  assert.equal(levels.audioControl, "ask");
  assert.equal(levels.getUserSettings, "ask");

  const approvalManager = createApprovalManager({
    levels,
    cancelWindowMs: 0,
    dispatch: (action, args) => dispatcher.dispatch(action, args)
  });
  const pendingAudio = await approvalManager.submit("audioControl", { action: "mute" });
  assert.equal(pendingAudio.approvalRequired, true);
  assert.match(pendingAudio.readBack, /Run Windows audio action "mute"/);
  const done = await approvalManager.approve(pendingAudio.id);
  assert.equal(done.executed, true);
  assert.equal(done.result.muted, true);

  dispatcher.broker.revokeScope("system");
  await assert.rejects(dispatcher.dispatch("getUserSettings", { setting: "theme" }), { code: "BLOCKED" });
  dispatcher.broker.restoreScope("system");
  const dry = await dispatcher.dispatch("sendNotification", { body: "Ready", approved: true, dryRun: true });
  assert.equal(dry.dryRun, true);
});
