import { win32 } from "node:path";
import { realpath as nodeRealpath } from "node:fs/promises";

export class PathSafetyError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "PathSafetyError";
    this.code = code;
  }
}

export function normalizeWindowsPath(input) {
  if (typeof input !== "string" || input.length === 0 || input.includes("\0")) {
    throw new PathSafetyError("NOT_ALLOWED", "A non-empty Windows absolute path is required.");
  }

  const slashed = input.replaceAll("/", "\\");
  if (/^\\\\[?.]\\/.test(slashed)) {
    throw new PathSafetyError("NOT_ALLOWED", "Windows device paths are not allowed.");
  }
  if (slashed.startsWith("\\\\")) {
    throw new PathSafetyError("NOT_ALLOWED", "UNC network paths are not allowed.");
  }
  if (/^[a-z]:[^\\]/i.test(slashed) || !/^[a-z]:\\/i.test(slashed)) {
    throw new PathSafetyError("NOT_ALLOWED", "Only absolute drive-letter paths are allowed.");
  }

  const normalized = win32.normalize(slashed);
  if (!/^[a-z]:\\/i.test(normalized)) {
    throw new PathSafetyError("NOT_ALLOWED", "Path could not be normalized safely.");
  }
  return normalized;
}

export function isPathWithin(rootPath, candidatePath) {
  const root = normalizeWindowsPath(rootPath).replace(/[\\]+$/, "").toLowerCase();
  const candidate = normalizeWindowsPath(candidatePath).replace(/[\\]+$/, "").toLowerCase();
  if (root === candidate) return true;
  const relative = win32.relative(root, candidate);
  return relative !== ".." && !relative.startsWith("..\\") && !win32.isAbsolute(relative);
}

export async function resolveApprovedPath(candidatePath, approvedFolders, { realpath = nodeRealpath } = {}) {
  if (!Array.isArray(approvedFolders) || approvedFolders.length === 0) {
    throw new PathSafetyError("NOT_ALLOWED", "No approved folders are configured.");
  }

  const candidate = normalizeWindowsPath(candidatePath);
  for (const folder of approvedFolders) {
    const root = normalizeWindowsPath(folder);
    if (!isPathWithin(root, candidate)) continue;

    let realRoot;
    let realCandidate;
    try {
      [realRoot, realCandidate] = await Promise.all([realpath(root), realpath(candidate)]);
    } catch (error) {
      if (error?.code === "ENOENT") throw new PathSafetyError("NOT_FOUND", "The requested path or approved folder does not exist.");
      throw new PathSafetyError("NOT_ALLOWED", "The requested path could not be verified safely.");
    }

    const canonicalRoot = normalizeWindowsPath(realRoot);
    const canonicalCandidate = normalizeWindowsPath(realCandidate);
    if (!isPathWithin(canonicalRoot, canonicalCandidate)) {
      throw new PathSafetyError("NOT_ALLOWED", "A symlink or junction resolves outside the approved folder.");
    }
    return canonicalCandidate;
  }

  throw new PathSafetyError("NOT_ALLOWED", "The requested path is outside all approved folders.");
}
