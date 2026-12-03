import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createScreenshotAction, POWERSHELL_SCREENSHOT_SCRIPT } from "../agents/windows/src/actions/screenshot.js";

const folder = "C:\\Safe\\Screenshots";
const approvedFolders = ["C:\\Safe"];

function makeFs({ existing = [], outputSize = 1024, outputExists = true } = {}) {
  const removed = [];
  return {
    removed,
    async stat(path) {
      if (path === folder) return { isDirectory: () => true, isFile: () => false };
      if (path.includes("oracle-screen-") && outputExists) return { isDirectory: () => false, isFile: () => true, size: outputSize, mtime: new Date(0) };
      const item = existing.find(entry => folder + "\\" + entry.name === path);
      if (item) return { isDirectory: () => false, isFile: () => true, size: 100, mtimeMs: item.mtime };
      throw Object.assign(new Error("missing"), { code: "ENOENT" });
    },
    async readdir() { return existing.map(entry => ({ name: entry.name, isFile: () => true })); },
    async unlink(path) { removed.push(path); }
  };
}

function fakeSpawner(calls) {
  return (executable, args, options) => {
    calls.push({ executable, args, options });
    const child = new EventEmitter();
    queueMicrotask(() => { child.emit("spawn"); child.emit("close", 0); });
    return child;
  };
}

const realpath = async path => path;

test("screenshot action requires explicit per-request approval", async () => {
  const action = createScreenshotAction({ screenshotsFolder: folder, approvedFolders, realpath, fs: makeFs() });
  await assert.rejects(action.takeScreenshot({}), { code: "NOT_ALLOWED" });
});

test("screenshot uses fixed PowerShell arguments, no shell, and returns path only", async () => {
  const calls = [];
  const action = createScreenshotAction({ screenshotsFolder: folder, approvedFolders, realpath, fs: makeFs(), spawner: fakeSpawner(calls), now: () => new Date("2026-12-03T10:00:00.000Z"), randomBytes: () => Buffer.from("abcd") });
  const result = await action.takeScreenshot({ approved: true });
  assert.match(result.path, /^C:\\\\Safe\\\\Screenshots\\\\oracle-screen-/);
  assert.deepEqual(Object.keys(result), ["path"]);
  assert.equal(calls[0].options.shell, false);
  assert.ok(calls[0].args.includes("-EncodedCommand"));
  assert.equal(Buffer.from(calls[0].args.at(-1), "base64").toString("utf16le"), POWERSHELL_SCREENSHOT_SCRIPT);
  assert.equal(calls[0].options.env.ORACLE_SCREENSHOT_PATH, result.path);
});

test("screenshot dryRun validates approval and folder but does not launch", async () => {
  const calls = [];
  const action = createScreenshotAction({ screenshotsFolder: folder, approvedFolders, realpath, fs: makeFs(), spawner: fakeSpawner(calls) });
  const result = await action.takeScreenshot({ approved: true, dryRun: true });
  assert.equal(result.dryRun, true);
  assert.equal(calls.length, 0);
});

test("screenshots clean up oldest files before exceeding the count limit", async () => {
  const fs = makeFs({ existing: [{ name: "oracle-screen-old.png", mtime: 1 }, { name: "oracle-screen-new.png", mtime: 2 }] });
  const calls = [];
  const action = createScreenshotAction({ screenshotsFolder: folder, approvedFolders, realpath, fs, spawner: fakeSpawner(calls), maxCount: 2 });
  await action.takeScreenshot({ approved: true });
  assert.deepEqual(fs.removed, [folder + "\\oracle-screen-old.png"]);
});

test("screenshot rejects oversized output and removes it", async () => {
  const fs = makeFs({ outputSize: 1000 });
  const calls = [];
  const action = createScreenshotAction({ screenshotsFolder: folder, approvedFolders, realpath, fs, spawner: fakeSpawner(calls), maxFileBytes: 10 });
  await assert.rejects(action.takeScreenshot({ approved: true }), { code: "BLOCKED" });
  assert.equal(fs.removed.length, 1);
});

test("screenshot folder outside approved roots is rejected", async () => {
  const action = createScreenshotAction({ screenshotsFolder: "C:\\Windows\\Temp", approvedFolders, realpath, fs: makeFs(), spawner: fakeSpawner([]) });
  await assert.rejects(action.takeScreenshot({ approved: true }), { code: "NOT_ALLOWED" });
});

test("screenshot is registered through the central dispatcher and remains approval-gated", async () => {
  const { createActionDispatcher } = await import("../agents/windows/src/actions/dispatcher.js");
  const dispatcher = createActionDispatcher({
    approvedFolders,
    realpath,
    spawner: fakeSpawner([]),
    fs: makeFs(),
    screenshotOptions: { screenshotsFolder: folder }
  });
  await assert.rejects(dispatcher.dispatch("takeScreenshot", { approved: false }), { code: "NOT_ALLOWED" });
  const result = await dispatcher.dispatch("takeScreenshot", { approved: true, dryRun: true });
  assert.equal(result.dryRun, true);
});

test("screenshot configuration rejects a zero count limit", () => {
  assert.throws(() => createScreenshotAction({ maxCount: 0 }), /positive integer/);
});
