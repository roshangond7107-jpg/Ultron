import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createActionDispatcher } from "../agents/windows/src/actions/dispatcher.js";
import { createWindowsCommandHandlers } from "../agents/windows/src/adapter.js";
import { createApprovalManager, loadActionLevels } from "../agents/windows/src/security/approval-manager.js";
import { fileURLToPath } from "node:url";

test("searchFiles finds approved files recursively using natural-language tokens and supports cancellation", async () => {
  const root = await mkdtemp(join(tmpdir(), "oracle-w012-"));
  const sub = join(root, "Biology");
  const outside = await mkdtemp(join(tmpdir(), "oracle-w012-out-"));
  try {
    await mkdir(sub, { recursive: true });
    await writeFile(join(sub, "cell-revision-notes.txt"), "Cell membrane notes");
    await writeFile(join(root, "physics-formulas.md"), "F=ma");
    await writeFile(join(outside, "secret.txt"), "outside");

    const dispatcher = createActionDispatcher({
      approvedFolders: [root],
      realpath: async p => p
    });

    const dry = await dispatcher.dispatch("searchFiles", { query: "find my biology cell notes", dryRun: true });
    assert.equal(dry.dryRun, true);

    const found = await dispatcher.dispatch("searchFiles", { query: "find my biology cell files" });
    assert.equal(found.matches.length, 1);
    assert.equal(found.matches[0].name, "cell-revision-notes.txt");

    await assert.rejects(dispatcher.dispatch("searchFiles", { query: "secret", folder: outside }), { code: "NOT_ALLOWED" });

    const abort = new AbortController();
    abort.abort();
    await assert.rejects(dispatcher.dispatch("searchFiles", { query: "biology", signal: abort.signal }), { code: "TIMEOUT" });
  } finally {
    await rm(root, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

test("copyFile, moveFile, renameFile, and undoLastFileOp enforce preview, approval, no-overwrite, and real rollback", async () => {
  const root = await mkdtemp(join(tmpdir(), "oracle-w014-"));
  const destDir = join(root, "Archive");
  try {
    await mkdir(destDir, { recursive: true });
    const srcFile = join(root, "notes.txt");
    const copiedFile = join(destDir, "notes-copy.txt");
    const movedFile = join(destDir, "notes-moved.txt");
    const renamedFile = join(destDir, "notes-final.txt");
    await writeFile(srcFile, "NCERT Chapter 4 notes");
    await writeFile(join(root, "existing.txt"), "do not overwrite");

    const dispatcher = createActionDispatcher({ approvedFolders: [root], realpath: async p => p });
    const handlers = createWindowsCommandHandlers(dispatcher);

    const copyPreview = await handlers["windows.copyFile"]({ sourcePath: srcFile, destinationPath: copiedFile, dryRun: true });
    assert.equal(copyPreview.dryRun, true);
    assert.equal(copyPreview.willOverwrite, false);

    await assert.rejects(dispatcher.dispatch("copyFile", { sourcePath: srcFile, destinationPath: copiedFile }), { code: "NOT_ALLOWED" });
    await assert.rejects(dispatcher.dispatch("copyFile", { sourcePath: srcFile, destinationPath: join(root, "existing.txt"), approved: true }), { code: "NOT_ALLOWED" });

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
    assert.equal(await readFile(copiedFile, "utf8"), "NCERT Chapter 4 notes");

    const undoCopy = await dispatcher.dispatch("undoLastFileOp", { approved: true });
    assert.equal(undoCopy.revertedAction, "copyFile");
    await assert.rejects(readFile(copiedFile, "utf8"));

    const moved = await dispatcher.dispatch("moveFile", { sourcePath: srcFile, destinationPath: movedFile, approved: true });
    assert.equal(moved.moved, true);

    const renamed = await dispatcher.dispatch("renameFile", { sourcePath: movedFile, newName: "notes-final.txt", approved: true });
    assert.equal(renamed.renamed, true);
    assert.equal(await readFile(renamedFile, "utf8"), "NCERT Chapter 4 notes");

    const undoRename = await dispatcher.dispatch("undoLastFileOp", { approved: true });
    assert.equal(undoRename.revertedAction, "renameFile");
    assert.equal(await readFile(movedFile, "utf8"), "NCERT Chapter 4 notes");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
