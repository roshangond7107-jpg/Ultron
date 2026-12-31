import { spawn as nodeSpawn } from "node:child_process";
import { ActionError } from "./action-error.js";
import { createScreenshotAction } from "./screenshot.js";
import { createScreenContextActions } from "./screen-context.js";
import { createClipboardActions } from "./clipboard.js";
import { createWindowControlActions } from "./window-control.js";
import { createUiAutomationActions } from "./ui-automation.js";
import { createSystemControlActions } from "./system-controls.js";
import { createFileOpsActions } from "./file-ops.js";
import { createBrowserSessionActions } from "./browser-session.js";
import { planUpdate, verifyReleaseManifest } from "../installer-rollback.js";
import {
  LOCAL_STT_PROFILES,
  createLocalSttAdapter,
  createLocalTtsTurnController,
  createLocalWakeWordDetector,
  createMicPrivacyController
} from "../voice/local-voice-pipeline.js";
import { createWhisperRunner } from "../voice/whisper-runner.js";
import { copyFile as nodeCopyFile, open as nodeOpen, readdir, rename as nodeRename, stat, unlink } from "node:fs/promises";
import pathModule, { win32 } from "node:path";
import { fileURLToPath } from "node:url";
import { isBlockedName } from "../security/allow-lists.js";
import { createCapabilityBroker } from "../security/capability-broker.js";
import { PathSafetyError, normalizeWindowsPath, resolveApprovedPath } from "../security/path-safety.js";

function withTimeout(operation, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new ActionError("TIMEOUT", "The action exceeded its time limit."));
    }, timeoutMs);

    Promise.resolve().then(operation).then(value => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    }, error => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
  });
}

function safeError(error) {
  if (error instanceof ActionError) return error;
  if (error instanceof PathSafetyError) return new ActionError(error.code, error.message);
  if (error?.code === "ENOENT") return new ActionError("NOT_FOUND", "The requested item was not found.");
  if (error?.code === "EACCES" || error?.code === "EPERM") return new ActionError("NOT_ALLOWED", "Windows denied access to the requested item.");
  return new ActionError("NOT_ALLOWED", "The requested action could not be completed safely.");
}

function spawnAndWait(spawner, executable, args, timeoutMs) {
  return withTimeout(() => new Promise((resolve, reject) => {
    let child;
    let spawned = false;
    try {
      child = spawner(executable, args, { shell: false, windowsHide: true, stdio: "ignore" });
    } catch {
      reject(new ActionError("NOT_ALLOWED", "The process could not be started."));
      return;
    }
    child.once("error", () => reject(new ActionError("NOT_FOUND", "The approved application could not be started.")));
    child.once("spawn", () => {
      spawned = true;
      resolve({ pid: Number.isInteger(child.pid) ? child.pid : null });
    });
    child.once("close", () => {
      if (!spawned) reject(new ActionError("NOT_FOUND", "The approved application exited before starting."));
    });
  }), timeoutMs);
}

export function createActionDispatcher({
  apps = [],
  approvedFolders = [],
  spawner = nodeSpawn,
  fs = { readdir, stat, copyFile: nodeCopyFile, rename: nodeRename, unlink, open: nodeOpen },
  realpath,
  explorerPath = "C:\\Windows\\explorer.exe",
  timeoutMs = 5000,
  maxEntries = 100,
  screenshotOptions = {},
  screenContextOptions = {},
  clipboardOptions = {},
  windowControlOptions = {},
  uiAutomationOptions = {},
  systemControlOptions = {},
  fileOpsOptions = {},
  browserSessionOptions = {},
  voicePipelineOptions = {},
  capabilityBroker = null,
  isEmergencyStopped = async () => false
} = {}) {
  const appMap = new Map(apps.map(app => [app.id, app]));
  const folderList = [...approvedFolders];
  const options = realpath ? { realpath } : {};
  const screenshot = createScreenshotAction({ spawner, fs, realpath, approvedFolders, ...screenshotOptions });
  const screenContextAction = createScreenContextActions({ spawner, approvedFolders: folderList, realpath, timeoutMs, ...screenContextOptions });
  const clipboard = createClipboardActions({ spawner, ...clipboardOptions });
  const windowControl = createWindowControlActions({ spawner, timeoutMs, ...windowControlOptions });
  const uiAutomation = createUiAutomationActions({ spawner, timeoutMs, ...uiAutomationOptions });
  const systemControls = createSystemControlActions({ spawner, timeoutMs, ...systemControlOptions });
  const fileOps = createFileOpsActions({
    approvedFolders: folderList,
    fs: { readdir, stat, copyFile: nodeCopyFile, rename: nodeRename, unlink, open: nodeOpen, ...fs },
    realpath,
    ...fileOpsOptions
  });
  const browserSession = createBrowserSessionActions({
    spawner,
    timeoutMs,
    isEmergencyStopped,
    ...browserSessionOptions
  });
  const repoRoot = pathModule.resolve(pathModule.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
  const defaultWhisperDirs = [
    pathModule.join(repoRoot, ".oracle-local", "whisper", "Release"),
    pathModule.join(repoRoot, ".oracle-local", "whisper"),
    pathModule.join(repoRoot, "agents", "windows", "vendor", "whisper")
  ];
  const whisperRunner = voicePipelineOptions.whisperRunner ?? createWhisperRunner({
    searchDirs: voicePipelineOptions.whisperSearchDirs || defaultWhisperDirs
  });
  const whisperState = whisperRunner.status();
  const wakeDetector = createLocalWakeWordDetector(voicePipelineOptions.wake || {});
  const micPrivacy = createMicPrivacyController(voicePipelineOptions.mic || {});
  const sttAdapter = createLocalSttAdapter(voicePipelineOptions.stt || (
    whisperState.ready
      ? { engineId: "whisper.cpp-tiny", transcribeFn: whisperRunner.asTranscribeFn() }
      : {}
  ));
  const ttsController = createLocalTtsTurnController(voicePipelineOptions.tts || {});
  const broker = capabilityBroker ?? createCapabilityBroker();

  async function ensureNotStopped() {
    if (await isEmergencyStopped()) throw new ActionError("BLOCKED", "Emergency stop is active; all actions are disabled.");
  }

  async function approvedPath(path) {
    try {
      return await resolveApprovedPath(path, folderList, options);
    } catch (error) {
      throw safeError(error);
    }
  }

  async function openApp(id, { dryRun = false } = {}) {
    await ensureNotStopped();
    const app = appMap.get(id);
    if (!app || isBlockedName(app.id) || isBlockedName(app.displayName)) {
      throw new ActionError("NOT_ALLOWED", "That application is not on the approved apps list.");
    }
    let executablePath;
    try { executablePath = normalizeWindowsPath(app.executablePath); }
    catch { throw new ActionError("NOT_ALLOWED", "The approved app executable path is not a safe absolute local path."); }
    if (dryRun) return { dryRun: true, action: "openApp", appId: app.id, executablePath };
    const process = await spawnAndWait(spawner, executablePath, [], timeoutMs);
    return { opened: true, appId: app.id, pid: process.pid };
  }

  async function openFolder(path, { dryRun = false } = {}) {
    await ensureNotStopped();
    const safePath = await approvedPath(path);
    if (dryRun) return { dryRun: true, action: "openFolder", path: safePath };
    const info = await withTimeout(() => fs.stat(safePath), timeoutMs);
    if (!info.isDirectory()) throw new ActionError("NOT_ALLOWED", "The approved path is not a folder.");
    const process = await spawnAndWait(spawner, explorerPath, [safePath], timeoutMs);
    return { opened: true, pid: process.pid };
  }

  async function openFile(path, { dryRun = false } = {}) {
    await ensureNotStopped();
    const safePath = await approvedPath(path);
    if (dryRun) return { dryRun: true, action: "openFile", path: safePath };
    const info = await withTimeout(() => fs.stat(safePath), timeoutMs);
    if (!info.isFile()) throw new ActionError("NOT_ALLOWED", "The approved path is not a file.");
    const process = await spawnAndWait(spawner, explorerPath, [safePath], timeoutMs);
    return { opened: true, pid: process.pid };
  }

  async function listFolder(path, { dryRun = false } = {}) {
    await ensureNotStopped();
    const safePath = await approvedPath(path);
    if (dryRun) return { dryRun: true, action: "listFolder", path: safePath, limit: maxEntries };
    const info = await withTimeout(() => fs.stat(safePath), timeoutMs);
    if (!info.isDirectory()) throw new ActionError("NOT_ALLOWED", "The approved path is not a folder.");
    const entries = await withTimeout(() => fs.readdir(safePath, { withFileTypes: true }), timeoutMs);
    const result = [];
    for (const entry of entries.slice(0, maxEntries)) {
      const childPath = win32.join(safePath, entry.name);
      if (entry.isSymbolicLink()) await approvedPath(childPath);
      let type = entry.isDirectory() ? "directory" : entry.isFile() ? "file" : entry.isSymbolicLink() ? "symlink" : "other";
      let size = null;
      if (type === "file" || type === "symlink") {
        const childInfo = await withTimeout(() => fs.stat(childPath), timeoutMs);
        type = childInfo.isDirectory() ? "directory" : childInfo.isFile() ? "file" : "other";
        size = type === "file" ? childInfo.size : null;
      }
      result.push({ name: entry.name, type, size });
    }
    return { entries: result, truncated: entries.length > maxEntries };
  }

  async function fileInfo(path, { dryRun = false } = {}) {
    await ensureNotStopped();
    const safePath = await approvedPath(path);
    if (dryRun) return { dryRun: true, action: "fileInfo", path: safePath };
    const info = await withTimeout(() => fs.stat(safePath), timeoutMs);
    if (!info.isFile()) throw new ActionError("NOT_ALLOWED", "File information is available for files only.");
    return { size: info.size, modifiedAt: info.mtime.toISOString() };
  }

  async function takeScreenshot(args) { await ensureNotStopped(); return screenshot.takeScreenshot(args); }
  async function screenContext(args) { await ensureNotStopped(); return screenContextAction.screenContext(args); }
  async function clipboardRead(args) { await ensureNotStopped(); return clipboard.clipboardRead(args); }
  async function clipboardWrite(text, args) { await ensureNotStopped(); return clipboard.clipboardWrite(text, args); }
  async function clipboardClear(args) { await ensureNotStopped(); return clipboard.clipboardClear(args); }
  async function listWindows(args) { await ensureNotStopped(); return windowControl.listWindows(args); }
  async function focusWindow(args) { await ensureNotStopped(); return windowControl.focusWindow(args); }
  async function closeWindow(args) { await ensureNotStopped(); return windowControl.closeWindow(args); }
  async function inspectUi(args) { await ensureNotStopped(); return uiAutomation.inspectUi(args); }
  async function uiClickControl(args) { await ensureNotStopped(); return uiAutomation.uiClickControl(args); }
  async function sendKeys(args) { await ensureNotStopped(); return uiAutomation.sendKeys(args); }
  async function mouseAction(args) { await ensureNotStopped(); return uiAutomation.mouseAction(args); }
  async function sendNotification(args) { await ensureNotStopped(); return systemControls.sendNotification(args); }
  async function audioControl(args) { await ensureNotStopped(); return systemControls.audioControl(args); }
  async function getUserSettings(args) { await ensureNotStopped(); return systemControls.getUserSettings(args); }
  async function searchFiles(args) { await ensureNotStopped(); return fileOps.searchFiles(args); }
  async function searchPhotos(args) { await ensureNotStopped(); return fileOps.searchPhotos(args); }
  async function copyFile(args) { await ensureNotStopped(); return fileOps.copyFile(args); }
  async function moveFile(args) { await ensureNotStopped(); return fileOps.moveFile(args); }
  async function renameFile(args) { await ensureNotStopped(); return fileOps.renameFile(args); }
  async function undoLastFileOp(args) { await ensureNotStopped(); return fileOps.undoLastFileOp(args); }
  async function openBrowserUrl(args = {}) {
    await ensureNotStopped();
    return browserSession.openUrl({
      browser: args.browser,
      url: args.url,
      dryRun: args.dryRun === true,
      approved: args.approved === true
    });
  }
  async function planBrowserWorkflow(args = {}) {
    await ensureNotStopped();
    return browserSession.planWorkflow({ browser: args.browser, steps: args.steps });
  }
  async function localVoiceStatus() {
    await ensureNotStopped();
    return Object.freeze({
      wake: Object.freeze({ enabled: wakeDetector.isEnabled(), phrases: wakeDetector.getPhrases() }),
      mic: micPrivacy.getState(),
      stt: Object.freeze({
        activeProfile: sttAdapter.getProfile(),
        language: sttAdapter.getLanguage(),
        profiles: LOCAL_STT_PROFILES,
        whisper: whisperRunner.status()
      }),
      tts: ttsController.getState()
    });
  }
  const VOICE_CONTROL_COMMANDS = new Set([
    "enableWake", "disableWake", "setWakePhrases", "evaluateWake",
    "muteMic", "unmuteMic", "lockMic", "setSttLanguage", "bargeIn", "speakLocal", "transcribeFile"
  ]);
  async function localVoiceControl(args = {}) {
    await ensureNotStopped();
    const command = String(args.command || "").trim();
    if (!VOICE_CONTROL_COMMANDS.has(command)) {
      throw new ActionError("NOT_ALLOWED", "Unsupported local voice control command.");
    }
    if (args.dryRun === true) {
      return Object.freeze({ ok: true, dryRun: true, command, status: await localVoiceStatus() });
    }
    if (args.approved !== true) {
      throw new ActionError("NOT_ALLOWED", "Explicit approval is required for local voice control.");
    }
    switch (command) {
      case "enableWake":
        wakeDetector.setEnabled(true);
        break;
      case "disableWake":
        wakeDetector.setEnabled(false);
        break;
      case "setWakePhrases":
        wakeDetector.setPhrases(args.phrases);
        break;
      case "evaluateWake": {
        const evaluation = wakeDetector.evaluateTranscript(args.transcript);
        return Object.freeze({ ok: true, command, evaluation, status: await localVoiceStatus() });
      }
      case "muteMic":
        micPrivacy.setMuted(true);
        break;
      case "unmuteMic":
        micPrivacy.setMuted(false);
        break;
      case "lockMic":
        micPrivacy.lock();
        break;
      case "setSttLanguage":
        sttAdapter.setLanguage(String(args.language || "auto"));
        break;
      case "bargeIn": {
        const interrupted = ttsController.interrupt(String(args.reason || "barge-in"));
        return Object.freeze({ ok: true, command, interrupted, status: await localVoiceStatus() });
      }
      case "speakLocal": {
        const spoken = await ttsController.enqueue(String(args.text || ""), {
          language: String(args.language || sttAdapter.getLanguage())
        });
        return Object.freeze({ ok: true, command, spoken, status: await localVoiceStatus() });
      }
      case "transcribeFile": {
        const safePath = await approvedPath(String(args.path || ""));
        const transcription = await sttAdapter.transcribe(safePath, {
          typedFallback: String(args.typedFallback || "")
        });
        return Object.freeze({ ok: transcription.ok, command, transcription, status: await localVoiceStatus() });
      }
      default:
        throw new ActionError("NOT_ALLOWED", "Unsupported local voice control command.");
    }
    return Object.freeze({ ok: true, command, status: await localVoiceStatus() });
  }

  async function planReleaseUpdate(args = {}) {
    await ensureNotStopped();
    if (args.currentManifest && args.targetManifest) {
      return planUpdate({
        currentManifest: args.currentManifest,
        targetManifest: args.targetManifest,
        userDataPaths: Array.isArray(args.userDataPaths) ? args.userDataPaths : []
      });
    }
    return verifyReleaseManifest(args.manifest ?? args.targetManifest ?? null);
  }

  const handlers = {
    openApp, openFolder, openFile, listFolder, fileInfo,
    takeScreenshot, screenContext, clipboardRead, clipboardWrite, clipboardClear,
    listWindows, focusWindow, closeWindow,
    inspectUi, uiClickControl, sendKeys, mouseAction,
    sendNotification, audioControl, getUserSettings,
    searchFiles, searchPhotos, copyFile, moveFile, renameFile, undoLastFileOp,
    openBrowserUrl, planBrowserWorkflow, localVoiceStatus, localVoiceControl,
    planReleaseUpdate
  };

  return Object.freeze({
    async dispatch(action, args = {}) {
      const handler = handlers[action];
      if (!handler) throw new ActionError("NOT_ALLOWED", "This action is not available.");
      try {
        broker.assertAllowed(action);
        let invocation;
        if (action === "takeScreenshot" || action === "clipboardRead" || action === "clipboardClear" || action === "undoLastFileOp") {
          invocation = () => handler({ approved: args.approved === true, dryRun: args.dryRun === true });
        } else if (action === "screenContext") {
          invocation = () => handler({
            pid: args.pid,
            processName: args.processName,
            title: args.title,
            imagePath: args.imagePath,
            includeUiText: args.includeUiText !== false,
            runOcr: args.runOcr !== false,
            maxItems: args.maxItems,
            approved: args.approved === true,
            dryRun: args.dryRun === true
          });
        } else if (action === "clipboardWrite") {
          invocation = () => handler(args.text, { approved: args.approved === true, dryRun: args.dryRun === true });
        } else if (action === "listWindows") {
          invocation = () => handler({ query: args.query, dryRun: args.dryRun === true });
        } else if (action === "focusWindow") {
          invocation = () => handler({ pid: args.pid, processName: args.processName, title: args.title, dryRun: args.dryRun === true });
        } else if (action === "closeWindow") {
          invocation = () => handler({ pid: args.pid, processName: args.processName, title: args.title, approved: args.approved === true, dryRun: args.dryRun === true });
        } else if (action === "inspectUi") {
          invocation = () => handler({ pid: args.pid, processName: args.processName, title: args.title, maxElements: args.maxElements, dryRun: args.dryRun === true });
        } else if (action === "uiClickControl") {
          invocation = () => handler({
            pid: args.pid,
            processName: args.processName,
            title: args.title,
            automationId: args.automationId,
            name: args.name,
            controlType: args.controlType,
            approved: args.approved === true,
            dryRun: args.dryRun === true
          });
        } else if (action === "sendKeys") {
          invocation = () => handler({
            pid: args.pid,
            processName: args.processName,
            title: args.title,
            text: args.text,
            shortcut: args.shortcut,
            approved: args.approved === true,
            dryRun: args.dryRun === true
          });
        } else if (action === "mouseAction") {
          invocation = () => handler({
            pid: args.pid,
            processName: args.processName,
            title: args.title,
            action: args.action,
            x: args.x,
            y: args.y,
            button: args.button,
            delta: args.delta,
            approved: args.approved === true,
            dryRun: args.dryRun === true
          });
        } else if (action === "sendNotification") {
          invocation = () => handler({
            title: args.title,
            body: args.body,
            level: args.level,
            approved: args.approved === true,
            dryRun: args.dryRun === true
          });
        } else if (action === "audioControl") {
          invocation = () => handler({
            action: args.action,
            level: args.level,
            approved: args.approved === true,
            dryRun: args.dryRun === true
          });
        } else if (action === "getUserSettings") {
          invocation = () => handler({
            setting: args.setting,
            dryRun: args.dryRun === true
          });
        } else if (action === "searchFiles") {
          invocation = () => handler({ query: args.query, folder: args.folder, maxResults: args.maxResults, maxDepth: args.maxDepth, dryRun: args.dryRun === true, signal: args.signal });
        } else if (action === "searchPhotos") {
          invocation = () => handler({
            query: args.query,
            after: args.after,
            before: args.before,
            minWidth: args.minWidth,
            minHeight: args.minHeight,
            orientation: args.orientation,
            folder: args.folder,
            maxResults: args.maxResults,
            maxDepth: args.maxDepth,
            dryRun: args.dryRun === true,
            signal: args.signal
          });
        } else if (action === "copyFile" || action === "moveFile") {
          invocation = () => handler({ sourcePath: args.sourcePath, destinationPath: args.destinationPath, approved: args.approved === true, dryRun: args.dryRun === true });
        } else if (action === "renameFile") {
          invocation = () => handler({ sourcePath: args.sourcePath, newName: args.newName, approved: args.approved === true, dryRun: args.dryRun === true });
        } else if (action === "openBrowserUrl") {
          invocation = () => handler({ browser: args.browser, url: args.url, approved: args.approved === true, dryRun: args.dryRun === true });
        } else if (action === "planBrowserWorkflow") {
          invocation = () => handler({ browser: args.browser, steps: args.steps });
        } else if (action === "localVoiceStatus") {
          invocation = () => handler();
        } else if (action === "localVoiceControl") {
          invocation = () => handler({
            command: args.command,
            phrases: args.phrases,
            transcript: args.transcript,
            language: args.language,
            reason: args.reason,
            text: args.text,
            path: args.path,
            typedFallback: args.typedFallback,
            approved: args.approved === true,
            dryRun: args.dryRun === true
          });
        } else if (action === "planReleaseUpdate") {
          invocation = () => handler({
            manifest: args.manifest,
            currentManifest: args.currentManifest,
            targetManifest: args.targetManifest,
            userDataPaths: args.userDataPaths
          });
        } else {
          invocation = () => handler(args.id ?? args.path, { dryRun: args.dryRun === true });
        }
        return await withTimeout(invocation, timeoutMs * 2);
      } catch (error) {
        throw safeError(error);
      }
    },
    openApp,
    openFolder,
    openFile,
    listFolder,
    fileInfo,
    takeScreenshot,
    screenContext,
    clipboardRead,
    clipboardWrite,
    clipboardClear,
    listWindows,
    focusWindow,
    closeWindow,
    inspectUi,
    uiClickControl,
    sendKeys,
    mouseAction,
    sendNotification,
    audioControl,
    getUserSettings,
    searchFiles,
    searchPhotos,
    copyFile,
    moveFile,
    renameFile,
    undoLastFileOp,
    openBrowserUrl,
    planBrowserWorkflow,
    localVoiceStatus,
    localVoiceControl,
    planReleaseUpdate,
    clipboardMetadata: clipboard.metadata,
    windowControlMetadata: windowControl.metadata,
    uiAutomationMetadata: uiAutomation.metadata,
    systemControlsMetadata: systemControls.metadata,
    broker
  });
}
