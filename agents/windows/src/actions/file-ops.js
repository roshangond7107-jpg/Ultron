import { copyFile as fsCopyFile, open as fsOpen, readdir as fsReaddir, rename as fsRename, stat as fsStat, unlink as fsUnlink } from "node:fs/promises";
import { win32 } from "node:path";
import { ActionError } from "./action-error.js";
import { PathSafetyError, normalizeWindowsPath, resolveApprovedPath } from "../security/path-safety.js";

const FILLER_TOKENS = new Set(["find", "file", "files", "folder", "search", "my", "the", "for", "in", "on", "about", "named", "photo", "photos", "image", "images", "picture", "pictures"]);
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"]);
const HEADER_READ_BYTES = 65536;

/** Parses width and height from standard image file header bytes (PNG, GIF, BMP, WebP, JPEG). */
export function parseImageDimensions(bytes) {
  if (!bytes || bytes.length < 10) return null;
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);

  // PNG: 89 50 4E 47 0D 0A 1A 0A + IHDR
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), format: "png" };
  }
  // GIF: GIF87a / GIF89a
  if (buf.length >= 10 && buf.toString("ascii", 0, 3) === "GIF") {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8), format: "gif" };
  }
  // BMP
  if (buf.length >= 26 && buf[0] === 0x42 && buf[1] === 0x4d) {
    return { width: Math.abs(buf.readInt32LE(18)), height: Math.abs(buf.readInt32LE(22)), format: "bmp" };
  }
  // WebP
  if (buf.length >= 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const chunk = buf.toString("ascii", 12, 16);
    if (chunk === "VP8X" && buf.length >= 30) {
      const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      return { width: w, height: h, format: "webp" };
    }
    if (chunk === "VP8L" && buf.length >= 25) {
      const b0 = buf[21], b1 = buf[22], b2 = buf[23], b3 = buf[24];
      return { width: 1 + (b0 | ((b1 & 0x3f) << 8)), height: 1 + (((b1 & 0xc0) >> 6) | (b2 << 2) | ((b3 & 0x0f) << 10)), format: "webp" };
    }
    if (chunk === "VP8 " && buf.length >= 30) {
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff, format: "webp" };
    }
  }
  // JPEG: scan SOFn markers
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset + 8 < buf.length) {
      if (buf[offset] !== 0xff) break;
      const marker = buf[offset + 1];
      offset += 2;
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > buf.length) break;
      const segLen = buf.readUInt16BE(offset);
      if (segLen < 2) break;
      if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
        if (offset + 7 <= buf.length) {
          return { width: buf.readUInt16BE(offset + 5), height: buf.readUInt16BE(offset + 3), format: "jpeg" };
        }
        break;
      }
      offset += segLen;
    }
  }
  return null;
}

function tokenizeQuery(rawQuery, { allowEmpty = false } = {}) {
  const clean = String(rawQuery ?? "").trim().slice(0, 200);
  if (!clean) {
    if (allowEmpty) return { clean: "", tokens: [] };
    throw new ActionError("NOT_ALLOWED", "Enter a filename or topic to search approved folders.");
  }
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
  fs = { readdir: fsReaddir, stat: fsStat, copyFile: fsCopyFile, rename: fsRename, unlink: fsUnlink, open: fsOpen },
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

  async function readHeaderBytes(filePath) {
    if (typeof fs.open === "function") {
      const handle = await fs.open(filePath, "r");
      try {
        const buffer = Buffer.alloc(HEADER_READ_BYTES);
        const { bytesRead } = await handle.read(buffer, 0, HEADER_READ_BYTES, 0);
        return buffer.subarray(0, bytesRead);
      } finally {
        await handle.close();
      }
    }
    if (typeof fs.readFile === "function") {
      const data = await fs.readFile(filePath);
      const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
      return buf.subarray(0, HEADER_READ_BYTES);
    }
    return null;
  }

  async function walkApprovedDirectories({ roots, maxDepth, signal, onFile }) {
    let scanned = 0;
    let truncated = false;

    async function walk(root, currentDir, depth) {
      if (signal?.aborted) throw new ActionError("TIMEOUT", "File search was cancelled.");
      if (scanned >= maxSearchEntries || depth > maxDepth) { truncated = true; return; }
      const entries = await fs.readdir(currentDir, { withFileTypes: true });
      for (const entry of entries) {
        if (signal?.aborted) throw new ActionError("TIMEOUT", "File search was cancelled.");
        if (scanned >= maxSearchEntries) { truncated = true; return; }
        scanned += 1;
        const fullPath = win32.join(currentDir, entry.name);
        if (entry.isSymbolicLink()) await approvedPath(fullPath);

        if (entry.isDirectory()) {
          if (depth < maxDepth) await walk(root, fullPath, depth + 1);
          continue;
        }
        if (!entry.isFile()) continue;

        const relativePath = win32.relative(root, fullPath) || entry.name;
        await onFile({ entry, fullPath, relativePath });
      }
    }

    for (const root of roots) {
      const info = await fs.stat(root);
      if (!info.isDirectory()) continue;
      await walk(root, root, 0);
    }
    return { scanned, truncated };
  }

  async function searchFiles({ query, folder = null, maxResults = maxSearchResults, maxDepth = maxSearchDepth, dryRun = false, signal = null } = {}) {
    const { clean, tokens } = tokenizeQuery(query);
    if (!folderList.length) throw new ActionError("NOT_ALLOWED", "No approved folders are configured.");

    const roots = folder ? [await approvedPath(folder)] : await Promise.all(folderList.map(approvedPath));
    const cappedResults = Math.max(1, Math.min(100, Number(maxResults) || maxSearchResults));
    const cappedDepth = Math.max(0, Math.min(5, Number(maxDepth) || maxSearchDepth));
    if (dryRun) return { dryRun: true, action: "searchFiles", query: clean, roots, maxResults: cappedResults };

    const matches = [];
    const { scanned, truncated } = await walkApprovedDirectories({
      roots,
      maxDepth: cappedDepth,
      signal,
      onFile: async ({ entry, fullPath, relativePath }) => {
        const score = scoreCandidate(tokens, clean, entry.name, relativePath);
        if (score <= 0) return;
        let size = null;
        try { size = (await fs.stat(fullPath)).size; } catch {}
        matches.push({ name: entry.name, path: fullPath, relativePath, score, size });
      }
    });

    matches.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    return {
      query: clean,
      matches: matches.slice(0, cappedResults),
      scanned,
      truncated: truncated || matches.length > cappedResults
    };
  }

  async function searchPhotos({
    query = "",
    after = null,
    before = null,
    minWidth = null,
    minHeight = null,
    orientation = "all",
    folder = null,
    maxResults = maxSearchResults,
    maxDepth = maxSearchDepth,
    dryRun = false,
    signal = null
  } = {}) {
    const { clean, tokens } = tokenizeQuery(query, { allowEmpty: true });
    if (!folderList.length) throw new ActionError("NOT_ALLOWED", "No approved folders are configured.");

    const afterMs = after !== null && after !== undefined && after !== "" ? new Date(after).getTime() : null;
    const beforeMs = before !== null && before !== undefined && before !== "" ? new Date(before).getTime() : null;
    if ((afterMs !== null && !Number.isFinite(afterMs)) || (beforeMs !== null && !Number.isFinite(beforeMs))) {
      throw new ActionError("NOT_ALLOWED", "Enter valid photo filter dates.");
    }
    const reqMinWidth = Number.isFinite(Number(minWidth)) && Number(minWidth) > 0 ? Number(minWidth) : null;
    const reqMinHeight = Number.isFinite(Number(minHeight)) && Number(minHeight) > 0 ? Number(minHeight) : null;

    const roots = folder ? [await approvedPath(folder)] : await Promise.all(folderList.map(approvedPath));
    const cappedResults = Math.max(1, Math.min(100, Number(maxResults) || maxSearchResults));
    const cappedDepth = Math.max(0, Math.min(5, Number(maxDepth) || maxSearchDepth));
    if (dryRun) return { dryRun: true, action: "searchPhotos", query: clean, roots, orientation, maxResults: cappedResults };

    const matches = [];
    const { scanned, truncated } = await walkApprovedDirectories({
      roots,
      maxDepth: cappedDepth,
      signal,
      onFile: async ({ entry, fullPath, relativePath }) => {
        const ext = win32.extname(entry.name).toLowerCase();
        if (!IMAGE_EXTENSIONS.has(ext)) return;

        const score = tokens.length ? scoreCandidate(tokens, clean, entry.name, relativePath) : 10;
        if (score <= 0) return;

        let info;
        try { info = await fs.stat(fullPath); } catch { return; }
        const mtimeMs = info.mtime instanceof Date ? info.mtime.getTime() : Number(info.mtimeMs) || 0;
        if (afterMs !== null && mtimeMs < afterMs) return;
        if (beforeMs !== null && mtimeMs > beforeMs) return;

        let dims = null;
        try { dims = parseImageDimensions(await readHeaderBytes(fullPath)); } catch {}
        if (reqMinWidth !== null && (!dims || dims.width < reqMinWidth)) return;
        if (reqMinHeight !== null && (!dims || dims.height < reqMinHeight)) return;
        if (orientation === "landscape" && (!dims || dims.width <= dims.height)) return;
        if (orientation === "portrait" && (!dims || dims.height <= dims.width)) return;
        if (orientation === "square" && (!dims || dims.width !== dims.height)) return;

        matches.push({
          name: entry.name,
          path: fullPath,
          relativePath,
          extension: ext,
          size: info.size,
          modifiedAt: Number.isFinite(mtimeMs) && mtimeMs > 0 ? new Date(mtimeMs).toISOString() : null,
          width: dims?.width ?? null,
          height: dims?.height ?? null,
          format: dims?.format ?? ext.slice(1),
          score
        });
      }
    });

    matches.sort((a, b) => b.score - a.score || (b.modifiedAt || "").localeCompare(a.modifiedAt || "") || a.name.localeCompare(b.name));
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
    searchPhotos,
    copyFile,
    moveFile,
    renameFile,
    undoLastFileOp,
    lastUndoOp: () => (lastUndo ? { ...lastUndo } : null)
  });
}
