import { copyFile as fsCopyFile, readdir as fsReaddir, rename as fsRename, stat as fsStat, unlink as fsUnlink } from "node:fs/promises";
import { win32 } from "node:path";
import { ActionError } from "./action-error.js";
import { PathSafetyError, normalizeWindowsPath, resolveApprovedPath } from "../security/path-safety.js";

const FILLER_TOKENS = new Set(["find", "file", "files", "folder", "search", "my", "the", "for", "in", "on", "about", "named"]);

function tokenizeQuery(rawQuery) {
  const clean = String(rawQuery ?? "").trim().slice(0, 200);
  if (!clean) throw new ActionError("NOT_ALLOWED", "Enter a filename or topic to search approved folders.");
  const tokens = clean.toLowerCase().split(/[\s,./\\_-]+/).filter(Boolean);
  const meaningful = tokens.filter(t => !FILLER_TOKENS.has(t));
  return { clean, tokens: meaningful.length ? meaningful : tokens };
}

function scoreCandidate(tokens, cleanQuery, name, relativePath) {
  const nameLower = name.toLowerCase();
  const relLower = relativePath.toLowerCase();
  let score = 0;
  if (nameLower === cleanQuery.toLowerCase()) score += 100;
  else if (nameLower.includes(cleanQuery.toLowerCase())) score += 45;
  let matchedTokens = 0;
  for (const token of tokens) {
    if (nameLower.includes(token)) { score += 20; matchedTokens += 1; }
    else if (relLower.includes(token)) { score += 10; matchedTokens += 1; }
  }
  return matchedTokens === tokens.length || score >= 45 ? score : 0;
}

/**
 * Bounded natural-language file search and previewable reversible file actions
 * scoped strictly inside approved Windows folders.
 */
export function createFileOpsActions({
  approvedFolders = [],
  fs = { readdir: fsReaddir, stat: fsStat, copyFile: fsCopyFile, rename: fsRename, unlink: fsUnlink },
  realpath,
  maxSearchEntries = 1000,
  maxSearchResults = 25,
  maxSearchDepth = 4
} = {}) {
  const folderList = [...approvedFolders];
  const pathOptions = realpath ? { realpath } : {};
  let lastUndo = null;

  async function approvedPath(path) {
    try {
      return await resolveApprovedPath(path, folderList, pathOptions);
    } catch (error) {
      if (error instanceof PathSafetyError) throw new ActionError(error.code, error.message);
      throw new ActionError("NOT_ALLOWED", "The requested path could not be verified safely.");
    }
  }

  async function resolveApprovedDestination(destinationPath) {
    const normalized = normalizeWindowsPath(destinationPath);
    const parent = win32.dirname(normalized);
    const base = win32.basename(normalized);
    if (!base || base === "." || base === ".." || /[<>:"/\\|?*\u0000-\u001f]/.test(base)) {
      throw new ActionError("NOT_ALLOWED", "Enter a valid destination filename without forbidden characters.");
    }
    const safeParent = await approvedPath(parent);
    const parentInfo = await fs.stat(safeParent);
    if (!parentInfo.isDirectory()) throw new ActionError("NOT_ALLOWED", "Destination folder does not exist.");
    const targetPath = win32.join(safeParent, base);
    try {
      await fs.stat(targetPath);
      throw new ActionError("NOT_ALLOWED", "Destination file already exists; overwrites are refused for safety.");
    } catch (error) {
      if (error instanceof ActionError) throw error;
      if (error?.code !== "ENOENT") throw new ActionError("NOT_ALLOWED", "Could not verify destination availability.");
    }
    return targetPath;
  }

  async function searchFiles({ query, folder = null, maxResults = maxSearchResults, maxDepth = maxSearchDepth, dryRun = false, signal = null } = {}) {
    const { clean, tokens } = tokenizeQuery(query);
    if (!folderList.length) throw new ActionError("NOT_ALLOWED", "No approved folders are configured.");

    const roots = folder ? [await approvedPath(folder)] : await Promise.all(folderList.map(approvedPath));
    const cappedResults = Math.max(1, Math.min(100, Number(maxResults) || maxSearchResults));
    const cappedDepth = Math.max(0, Math.min(5, Number(maxDepth) || maxSearchDepth));
    if (dryRun) return { dryRun: true, action: "searchFiles", query: clean, roots, maxResults: cappedResults };

    const matches = [];
    let scanned = 0;
    let truncated = false;

    async function walk(root, currentDir, depth) {
      if (signal?.aborted) throw new ActionError("TIMEOUT", "File search was cancelled.");
      if (scanned >= maxSearchEntries || depth > cappedDepth) { truncated = true; return; }
      const entries = await fs.readdir(currentDir, { withFileTypes: true });
      for (const entry of entries) {
        if (signal?.aborted) throw new ActionError("TIMEOUT", "File search was cancelled.");
        if (scanned >= maxSearchEntries) { truncated = true; return; }
        scanned += 1;
        const fullPath = win32.join(currentDir, entry.name);
        if (entry.isSymbolicLink()) await approvedPath(fullPath);

        if (entry.isDirectory()) {
          if (depth < cappedDepth) await walk(root, fullPath, depth + 1);
          continue;
        }
        if (!entry.isFile()) continue;

        const relativePath = win32.relative(root, fullPath) || entry.name;
        const score = scoreCandidate(tokens, clean, entry.name, relativePath);
        if (score > 0) {
          let size = null;
          try { size = (await fs.stat(fullPath)).size; } catch {}
          matches.push({ name: entry.name, path: fullPath, relativePath, score, size });
        }
      }
    }

    for (const root of roots) {
      const info = await fs.stat(root);
      if (!info.isDirectory()) continue;
      await walk(root, root, 0);
    }

    matches.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    return {
      query: clean,
      matches: matches.slice(0, cappedResults),
      scanned,
      truncated: truncated || matches.length > cappedResults
    };
  }

  async function prepareTransfer(action, sourcePath, destinationPath) {
    const safeSource = await approvedPath(sourcePath);
    const sourceInfo = await fs.stat(safeSource);
    if (!sourceInfo.isFile()) throw new ActionError("NOT_ALLOWED", "Only files inside approved folders can be copied, moved, or renamed.");
    const safeDestination = await resolveApprovedDestination(destinationPath);
    if (safeSource.toLowerCase() === safeDestination.toLowerCase()) {
      throw new ActionError("NOT_ALLOWED", "Source and destination paths must be different.");
    }
    return { action, sourcePath: safeSource, destinationPath: safeDestination, bytes: sourceInfo.size, willOverwrite: false };
  }

  async function copyFile({ sourcePath, destinationPath, approved = false, dryRun = false } = {}) {
    const preview = await prepareTransfer("copyFile", sourcePath, destinationPath);
    if (dryRun) return { dryRun: true, ...preview };
    if (approved !== true) throw new ActionError("NOT_ALLOWED", "Copying a file requires explicit approval.");
    await fs.copyFile(preview.sourcePath, preview.destinationPath);
    lastUndo = { action: "copyFile", sourcePath: preview.sourcePath, destinationPath: preview.destinationPath };
    return { copied: true, sourcePath: preview.sourcePath, destinationPath: preview.destinationPath, reversible: true };
  }

  async function moveFile({ sourcePath, destinationPath, approved = false, dryRun = false } = {}) {
    const preview = await prepareTransfer("moveFile", sourcePath, destinationPath);
    if (dryRun) return { dryRun: true, ...preview };
    if (approved !== true) throw new ActionError("NOT_ALLOWED", "Moving a file requires explicit approval.");
    await fs.rename(preview.sourcePath, preview.destinationPath);
    lastUndo = { action: "moveFile", sourcePath: preview.sourcePath, destinationPath: preview.destinationPath };
    return { moved: true, sourcePath: preview.sourcePath, destinationPath: preview.destinationPath, reversible: true };
  }

  async function renameFile({ sourcePath, newName, approved = false, dryRun = false } = {}) {
    const safeSource = await approvedPath(sourcePath);
    const cleanName = String(newName ?? "").trim();
    if (!cleanName || cleanName.includes("\\") || cleanName.includes("/")) {
      throw new ActionError("NOT_ALLOWED", "Enter only a new filename without folder separators.");
    }
    const destinationPath = win32.join(win32.dirname(safeSource), cleanName);
    const preview = await prepareTransfer("renameFile", safeSource, destinationPath);
    if (dryRun) return { dryRun: true, ...preview };
    if (approved !== true) throw new ActionError("NOT_ALLOWED", "Renaming a file requires explicit approval.");
    await fs.rename(preview.sourcePath, preview.destinationPath);
    lastUndo = { action: "renameFile", sourcePath: preview.sourcePath, destinationPath: preview.destinationPath };
    return { renamed: true, sourcePath: preview.sourcePath, destinationPath: preview.destinationPath, reversible: true };
  }

  async function undoLastFileOp({ approved = false, dryRun = false } = {}) {
    if (!lastUndo) throw new ActionError("NOT_FOUND", "No recent file operation is available to undo.");
    if (dryRun) return { dryRun: true, action: "undoLastFileOp", undoTarget: { ...lastUndo } };
    if (approved !== true) throw new ActionError("NOT_ALLOWED", "Undoing a file operation requires explicit approval.");
    const op = lastUndo;
    if (op.action === "copyFile") {
      const safeCopy = await approvedPath(op.destinationPath);
      await fs.unlink(safeCopy);
      lastUndo = null;
      return { undone: true, revertedAction: "copyFile", removedCopyPath: safeCopy };
    }
    const currentFile = await approvedPath(op.destinationPath);
    const restoredTarget = await resolveApprovedDestination(op.sourcePath);
    await fs.rename(currentFile, restoredTarget);
    lastUndo = null;
    return { undone: true, revertedAction: op.action, restoredPath: restoredTarget };
  }

  return Object.freeze({
    searchFiles,
    copyFile,
    moveFile,
    renameFile,
    undoLastFileOp,
    lastUndoOp: () => (lastUndo ? { ...lastUndo } : null)
  });
}
