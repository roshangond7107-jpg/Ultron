import test from "node:test";
import assert from "node:assert/strict";
import { createApprovedFolderManager } from "../src/study/approved-folders.js";

function makeFileEntry(name, content, size = content.length) {
  return {
    kind: "file",
    name,
    getFile: async () => ({ name, size, text: async () => content })
  };
}

function makeDirHandle(name, entries, { permission = "granted" } = {}) {
  return {
    kind: "directory",
    name,
    queryPermission: async () => permission,
    requestPermission: async () => permission,
    values: async function* () {
      for (const entry of entries) yield entry;
    }
  };
}

test("approves read-only folders, searches nested files and filenames, and revokes access", async () => {
  const manager = createApprovedFolderManager({ indexedDB: null, now: () => 1700000000000 });
  const notesDir = makeDirHandle("StudyNotes", [
    makeFileEntry("syllabus.md", "Week 1 covers electrostatics and Gauss law."),
    makeDirHandle("physics", [
      makeFileEntry("capacitors-notes.txt", "Capacitance scales with dielectric permittivity."),
      makeFileEntry("binary.pdf", "ignored-text", 500)
    ])
  ]);

  let requestedMode = null;
  const folder = await manager.requestFolder({
    showDirectoryPicker: async (opts) => {
      requestedMode = opts.mode;
      return notesDir;
    }
  });
  assert.equal(requestedMode, "read");
  assert.equal(folder.name, "StudyNotes");
  assert.equal((await manager.listFolders()).length, 1);

  const byContent = await manager.search("gauss law");
  assert.equal(byContent.matches.length, 1);
  assert.equal(byContent.matches[0].folderName, "StudyNotes");
  assert.equal(byContent.matches[0].relativePath, "syllabus.md");
  assert.equal(byContent.matches[0].matchType, "content");
  assert.match(byContent.matches[0].snippet, /Gauss law/);

  const byName = await manager.search("capacitors");
  assert.equal(byName.matches[0].matchType, "filename");
  assert.equal(byName.matches[0].relativePath, "physics/capacitors-notes.txt");

  assert.equal(await manager.revokeFolder(folder.id), true);
  assert.equal((await manager.listFolders()).length, 0);
  const afterRevoke = await manager.search("gauss law");
  assert.equal(afterRevoke.matches.length, 0);
});

test("skips denied folders, enforces scan limits, and requires confirmation to revoke all", async () => {
  const manager = createApprovedFolderManager({ indexedDB: null });
  const granted = makeDirHandle("Permitted", [
    makeFileEntry("a.txt", "match one"),
    makeFileEntry("b.txt", "match two"),
    makeFileEntry("huge.txt", "match huge", 2_000_000)
  ]);
  const denied = makeDirHandle("Locked", [makeFileEntry("secret.txt", "match")], { permission: "prompt" });

  await manager.addHandle(granted);
  await assert.rejects(() => manager.addHandle(denied), /permission was denied/);

  const limited = await manager.search("match", { maxFiles: 1 });
  assert.equal(limited.filesScanned, 1);
  assert.equal(limited.limitReached, true);

  assert.equal(await manager.revokeAll(), false);
  assert.equal((await manager.listFolders()).length, 1);
  assert.equal(await manager.revokeAll({ confirmed: true }), true);
  assert.equal((await manager.listFolders()).length, 0);
});

test("fails clearly when showDirectoryPicker is unavailable or query is too short", async () => {
  const manager = createApprovedFolderManager({ indexedDB: null });
  await assert.rejects(() => manager.requestFolder({ showDirectoryPicker: undefined }), /showDirectoryPicker/);
  await assert.rejects(() => manager.search("a"), /at least 2 characters/);
});
