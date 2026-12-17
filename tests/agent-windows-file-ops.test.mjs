import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createActionDispatcher } from "../agents/windows/src/actions/dispatcher.js";
import { parseImageDimensions } from "../agents/windows/src/actions/file-ops.js";
import { createWindowsCommandHandlers } from "../agents/windows/src/adapter.js";
import { createApprovalManager, loadActionLevels } from "../agents/windows/src/security/approval-manager.js";

function createMemoryWindowsFs(initialDirs = [], initialFiles = {}) {
  const dirs = new Set(initialDirs.map(d => d.toLowerCase()));
  const normalizeEntry = (path, raw) => typeof raw === "object" && raw !== null && !Buffer.isBuffer(raw)
    ? { path, content: raw.content ?? "", mtime: raw.mtime ?? new Date(0) }
    : { path, content: raw, mtime: new Date(0) };
  const files = new Map(Object.entries(initialFiles).map(([k, v]) => [k.toLowerCase(), normalizeEntry(k, v)]));

  const findExactDir = p => initialDirs.find(d => d.toLowerCase() === p.toLowerCase()) || p;

  return {
    async stat(path) {
      const key = path.toLowerCase();
      if (dirs.has(key)) return { isDirectory: () => true, isFile: () => false, size: 0, mtime: new Date(0) };
      if (files.has(key)) {
        const entry = files.get(key);
        const len = Buffer.isBuffer(entry.content) ? entry.content.length : String(entry.content).length;
        return { isDirectory: () => false, isFile: () => true, size: len, mtime: entry.mtime };
      }
      const err = new Error("ENOENT: " + path);
      err.code = "ENOENT";
      throw err;
    },
    async readFile(path) {
      const entry = files.get(path.toLowerCase());
      if (!entry) {
        const err = new Error("ENOENT");
        err.code = "ENOENT";
        throw err;
      }
      return entry.content;
    },
    async open(path) {
      const entry = files.get(path.toLowerCase());
      if (!entry) {
        const err = new Error("ENOENT");
        err.code = "ENOENT";
        throw err;
      }
      const buf = Buffer.isBuffer(entry.content) ? entry.content : Buffer.from(String(entry.content), "utf8");
      return {
        async read(target, offset, length, position) {
          const slice = buf.subarray(position, position + length);
          slice.copy(target, offset);
          return { bytesRead: slice.length };
        },
        async close() {}
      };
    },
    async readdir(dir) {
      const prefix = dir.toLowerCase().replace(/\\+$/, "") + "\\";
      const out = [];
      const seen = new Set();
      for (const d of dirs) {
        if (!d.startsWith(prefix)) continue;
        const rest = findExactDir(d).slice(prefix.length);
        if (!rest || rest.includes("\\") || seen.has(rest.toLowerCase())) continue;
        seen.add(rest.toLowerCase());
        out.push({ name: rest, isDirectory: () => true, isFile: () => false, isSymbolicLink: () => false });
      }
      for (const f of files.values()) {
        const lower = f.path.toLowerCase();
        if (!lower.startsWith(prefix)) continue;
        const rest = f.path.slice(prefix.length);
        if (!rest || rest.includes("\\") || seen.has(rest.toLowerCase())) continue;
        seen.add(rest.toLowerCase());
        out.push({ name: rest, isDirectory: () => false, isFile: () => true, isSymbolicLink: () => false });
      }
      return out;
    },
    async copyFile(src, dest) {
      const srcEntry = files.get(src.toLowerCase());
      if (!srcEntry) {
        const err = new Error("ENOENT");
        err.code = "ENOENT";
        throw err;
      }
      files.set(dest.toLowerCase(), { path: dest, content: srcEntry.content });
    },
    async rename(src, dest) {
      const srcEntry = files.get(src.toLowerCase());
      if (!srcEntry) {
        const err = new Error("ENOENT");
        err.code = "ENOENT";
        throw err;
      }
      files.delete(src.toLowerCase());
      files.set(dest.toLowerCase(), { path: dest, content: srcEntry.content });
    },
    async unlink(target) {
      if (!files.delete(target.toLowerCase())) {
        const err = new Error("ENOENT");
        err.code = "ENOENT";
        throw err;
      }
    },
    readText: p => files.get(p.toLowerCase())?.content ?? null
  };
}

test("searchFiles finds approved files recursively using natural-language tokens and supports cancellation", async () => {
  const root = "C:\\Safe";
  const sub = "C:\\Safe\\Biology";
  const fs = createMemoryWindowsFs(
    [root, sub],
    {
      "C:\\Safe\\Biology\\cell-revision-notes.txt": "Cell membrane notes",
      "C:\\Safe\\physics-formulas.md": "F=ma"
    }
  );
  const dispatcher = createActionDispatcher({
    approvedFolders: [root],
    fs,
    realpath: async p => p
  });

  const dry = await dispatcher.dispatch("searchFiles", { query: "find my biology cell notes", dryRun: true });
  assert.equal(dry.dryRun, true);

  const found = await dispatcher.dispatch("searchFiles", { query: "find my biology cell files" });
  assert.equal(found.matches.length, 1);
  assert.equal(found.matches[0].name, "cell-revision-notes.txt");

  await assert.rejects(dispatcher.dispatch("searchFiles", { query: "secret", folder: "C:\\Windows" }), { code: "NOT_ALLOWED" });

  const abort = new AbortController();
  abort.abort();
  await assert.rejects(dispatcher.dispatch("searchFiles", { query: "biology", signal: abort.signal }), { code: "TIMEOUT" });
});

test("copyFile, moveFile, renameFile, and undoLastFileOp enforce preview, approval, no-overwrite, and real rollback", async () => {
  const root = "C:\\Safe";
  const archive = "C:\\Safe\\Archive";
  const srcFile = "C:\\Safe\\notes.txt";
  const copiedFile = "C:\\Safe\\Archive\\notes-copy.txt";
  const movedFile = "C:\\Safe\\Archive\\notes-moved.txt";
  const renamedFile = "C:\\Safe\\Archive\\notes-final.txt";

  const fs = createMemoryWindowsFs(
    [root, archive],
    {
      [srcFile]: "NCERT Chapter 4 notes",
      "C:\\Safe\\existing.txt": "do not overwrite"
    }
  );

  const dispatcher = createActionDispatcher({ approvedFolders: [root], fs, realpath: async p => p });
  const handlers = createWindowsCommandHandlers(dispatcher);

  const copyPreview = await handlers["windows.copyFile"]({ sourcePath: srcFile, destinationPath: copiedFile, dryRun: true });
  assert.equal(copyPreview.dryRun, true);
  assert.equal(copyPreview.willOverwrite, false);

  await assert.rejects(dispatcher.dispatch("copyFile", { sourcePath: srcFile, destinationPath: copiedFile }), { code: "NOT_ALLOWED" });
  await assert.rejects(dispatcher.dispatch("copyFile", { sourcePath: srcFile, destinationPath: "C:\\Safe\\existing.txt", approved: true }), { code: "NOT_ALLOWED" });

  const levels = await loadActionLevels({
    path: fileURLToPath(new URL("../agents/windows/approval-levels.example.json", import.meta.url))
  });
  const manager = createApprovalManager({
    levels,
    dispatch: (action, args) => dispatcher.dispatch(action, args),
    cancelWindowMs: 0
  });

  const copyReq = await manager.submit("copyFile", { sourcePath: srcFile, destinationPath: copiedFile });
  assert.match(copyReq.readBack, /Copy file notes\.txt to notes-copy\.txt/);
  const copyRes = await manager.approve(copyReq.id);
  assert.equal(copyRes.result.copied, true);
  assert.equal(fs.readText(copiedFile), "NCERT Chapter 4 notes");

  const undoCopy = await dispatcher.dispatch("undoLastFileOp", { approved: true });
  assert.equal(undoCopy.revertedAction, "copyFile");
  assert.equal(fs.readText(copiedFile), null);

  const moved = await dispatcher.dispatch("moveFile", { sourcePath: srcFile, destinationPath: movedFile, approved: true });
  assert.equal(moved.moved, true);

  const renamed = await dispatcher.dispatch("renameFile", { sourcePath: movedFile, newName: "notes-final.txt", approved: true });
  assert.equal(renamed.renamed, true);
  assert.equal(fs.readText(renamedFile), "NCERT Chapter 4 notes");

  const undoRename = await dispatcher.dispatch("undoLastFileOp", { approved: true });
  assert.equal(undoRename.revertedAction, "renameFile");
  assert.equal(fs.readText(movedFile), "NCERT Chapter 4 notes");
});

test("searchPhotos parses real PNG/JPEG dimensions and filters by query, date, and orientation", async () => {
  const pngHeader = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(pngHeader, 0);
  pngHeader.writeUInt32BE(1920, 16);
  pngHeader.writeUInt32BE(1080, 20);
  assert.deepEqual(parseImageDimensions(pngHeader), { width: 1920, height: 1080, format: "png" });

  const jpegHeader = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x04, 0x38, 0x02, 0x58]);
  assert.deepEqual(parseImageDimensions(jpegHeader), { width: 600, height: 1080, format: "jpeg" });

  const root = "C:\\Safe";
  const photosDir = "C:\\Safe\\Photos";
  const fs = createMemoryWindowsFs(
    [root, photosDir],
    {
      "C:\\Safe\\Photos\\campus-sunset.png": { content: pngHeader, mtime: new Date("2026-12-05T10:00:00Z") },
      "C:\\Safe\\Photos\\portrait-id.jpg": { content: jpegHeader, mtime: new Date("2026-12-01T10:00:00Z") },
      "C:\\Safe\\Photos\\notes.txt": { content: "not a photo", mtime: new Date("2026-12-06T10:00:00Z") }
    }
  );
  const dispatcher = createActionDispatcher({ approvedFolders: [root], fs, realpath: async p => p });

  const landscape = await dispatcher.dispatch("searchPhotos", {
    orientation: "landscape",
    after: "2026-12-04T00:00:00Z"
  });
  assert.equal(landscape.matches.length, 1);
  assert.equal(landscape.matches[0].name, "campus-sunset.png");
  assert.equal(landscape.matches[0].width, 1920);
  assert.equal(landscape.matches[0].height, 1080);

  const portrait = await dispatcher.dispatch("searchPhotos", { query: "portrait", orientation: "portrait" });
  assert.equal(portrait.matches.length, 1);
  assert.equal(portrait.matches[0].width, 600);
});
