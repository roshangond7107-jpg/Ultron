import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createActionDispatcher } from "../agents/windows/src/actions/dispatcher.js";

const apps = [{ id: "notepad", displayName: "Notepad", executablePath: "C:\\Windows\\System32\\notepad.exe" }];
const approvedFolders = ["C:\\Safe"];

function fakeSpawner(calls) {
  return (executable, args, options) => {
    calls.push({ executable, args, options });
    const child = new EventEmitter();
    child.pid = 1234;
    queueMicrotask(() => child.emit("spawn"));
    return child;
  };
}

const realpath = async path => path;
const fakeFs = {
  async stat(path) {
    if (path.endsWith("folder")) return { isDirectory: () => true, isFile: () => false, size: 0, mtime: new Date(0) };
    return { isDirectory: () => false, isFile: () => true, size: 42, mtime: new Date("2026-01-01T00:00:00Z") };
  },
  async readdir() {
    return [
      { name: "notes.txt", isDirectory: () => false, isFile: () => true, isSymbolicLink: () => false },
      { name: "subfolder", isDirectory: () => true, isFile: () => false, isSymbolicLink: () => false }
    ];
  }
};

test("openApp spawns only the allow-listed executable with shell disabled", async () => {
  const calls = [];
  const dispatcher = createActionDispatcher({ apps, approvedFolders, spawner: fakeSpawner(calls), realpath });
  const result = await dispatcher.dispatch("openApp", { id: "notepad" });
  assert.equal(result.opened, true);
  assert.equal(calls[0].executable, apps[0].executablePath);
  assert.deepEqual(calls[0].args, []);
  assert.equal(calls[0].options.shell, false);
  await assert.rejects(dispatcher.dispatch("openApp", { id: "powershell" }), { code: "NOT_ALLOWED" });
});

test("folder and file actions use Explorer with argument arrays and no shell", async () => {
  const calls = [];
  const dispatcher = createActionDispatcher({ apps, approvedFolders, spawner: fakeSpawner(calls), fs: fakeFs, realpath });
  assert.equal((await dispatcher.openFolder("C:\\Safe\\folder")).opened, true);
  assert.equal((await dispatcher.openFile("C:\\Safe\\notes.txt")).opened, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].options.shell, false);
  assert.deepEqual(calls[1].args, ["C:\\Safe\\notes.txt"]);
});

test("listFolder returns capped names, types and sizes", async () => {
  const dispatcher = createActionDispatcher({ apps, approvedFolders, fs: fakeFs, realpath, maxEntries: 1 });
  const result = await dispatcher.listFolder("C:\\Safe\\folder");
  assert.deepEqual(result.entries, [{ name: "notes.txt", type: "file", size: 42 }]);
  assert.equal(result.truncated, true);
});

test("fileInfo returns size and modified time only", async () => {
  const dispatcher = createActionDispatcher({ apps, approvedFolders, fs: fakeFs, realpath });
  const result = await dispatcher.fileInfo("C:\\Safe\\notes.txt");
  assert.deepEqual(Object.keys(result).sort(), ["modifiedAt", "size"]);
  assert.equal(result.size, 42);
});

test("all path actions reject paths outside approved folders", async () => {
  const dispatcher = createActionDispatcher({ apps, approvedFolders, fs: fakeFs, realpath });
  await assert.rejects(dispatcher.openFolder("C:\\Windows"), { code: "NOT_ALLOWED" });
  await assert.rejects(dispatcher.openFile("C:\\Windows\\secret.txt"), { code: "NOT_ALLOWED" });
  await assert.rejects(dispatcher.listFolder("C:\\Windows"), { code: "NOT_ALLOWED" });
  await assert.rejects(dispatcher.fileInfo("C:\\Windows\\secret.txt"), { code: "NOT_ALLOWED" });
});

test("dryRun validates allow-lists and paths without spawning", async () => {
  const calls = [];
  const dispatcher = createActionDispatcher({ apps, approvedFolders, spawner: fakeSpawner(calls), realpath });
  const result = await dispatcher.dispatch("openApp", { id: "notepad", dryRun: true });
  assert.equal(result.dryRun, true);
  assert.equal(calls.length, 0);
});

test("unknown actions are denied and per-action timeouts are structured", async () => {
  const dispatcher = createActionDispatcher({ apps, approvedFolders, realpath, timeoutMs: 5, fs: { stat: () => new Promise(() => {}), readdir: async () => [] } });
  await assert.rejects(dispatcher.dispatch("runShell", {}), { code: "NOT_ALLOWED" });
  await assert.rejects(dispatcher.fileInfo("C:\\Safe\\notes.txt"), { code: "TIMEOUT" });
});

test("symlink entries that resolve outside the approved root are rejected", async () => {
  const dispatcher = createActionDispatcher({
    apps, approvedFolders, realpath: async path => path.endsWith("shortcut") ? "C:\\Windows\\secret" : path,
    fs: {
      stat: async () => ({ isDirectory: () => true, isFile: () => false, size: 0, mtime: new Date(0) }),
      readdir: async () => [{ name: "shortcut", isDirectory: () => false, isFile: () => false, isSymbolicLink: () => true }]
    }
  });
  await assert.rejects(dispatcher.listFolder("C:\\Safe\\folder"), { code: "NOT_ALLOWED" });
});
