/**
 * W-039 — Safe Windows installer, updater, and rollback planner/verifier.
 * Never deletes or overwrites protected user data or modifies the OS without explicit action.
 */

import { createHash } from "node:crypto";

const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const SHA256_RE = /^[a-f0-9]{64}$/i;
const DEFAULT_PROTECTED_PATTERNS = Object.freeze([
  "oracle_study",
  ".oracle-local",
  "agents/windows/config.json",
  "agents/windows/pairing-token",
  "agents/windows/approved-folders.json",
  "agents/windows/apps.json",
  "agents/windows/approval-levels.json",
  ".env"
]);

export function computeFileSha256(content) {
  return createHash("sha256").update(content).digest("hex");
}

function normalizeRelPath(raw) {
  if (typeof raw !== "string") return null;
  const slash = raw.replace(/\\/g, "/").trim();
  if (!slash || slash.startsWith("/") || /^[A-Za-z]:/.test(slash) || slash.startsWith("//") || slash.includes("\0")) {
    return null;
  }
  const parts = slash.split("/");
  if (parts.some(p => !p || p === "." || p === "..")) return null;
  return parts.join("/");
}

export function isProtectedUserPath(relPath, extraProtected = []) {
  const normalized = String(relPath || "").replace(/\\/g, "/").toLowerCase();
  const list = [...DEFAULT_PROTECTED_PATTERNS, ...extraProtected];
  return list.some(pattern => {
    const p = String(pattern || "").replace(/\\/g, "/").toLowerCase();
    return p && (normalized === p || normalized.startsWith(`${p}/`) || normalized.includes(p));
  });
}

export function verifyReleaseManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    return Object.freeze({ ok: false, errors: Object.freeze(["Manifest must be a plain object."]) });
  }
  if (typeof manifest.version !== "string" || !SEMVER_RE.test(manifest.version)) {
    errors.push("Manifest version must be valid semver (e.g. 0.9.0).");
  }
  const minNode = Number(manifest.minNodeMajor ?? 22);
  if (!Number.isInteger(minNode) || minNode < 22) {
    errors.push("Manifest minNodeMajor must be an integer >= 22.");
  }
  if (!Array.isArray(manifest.files) || manifest.files.length === 0) {
    errors.push("Manifest must list at least one file entry.");
  } else {
    const seen = new Set();
    for (const entry of manifest.files) {
      const safePath = normalizeRelPath(entry?.path);
      if (!safePath) errors.push(`Unsafe manifest file path: ${String(entry?.path || "")}`);
      else if (seen.has(safePath)) errors.push(`Duplicate manifest file path: ${safePath}`);
      else seen.add(safePath);
      if (typeof entry?.sha256 !== "string" || !SHA256_RE.test(entry.sha256)) {
        errors.push(`Invalid SHA-256 checksum for ${safePath || "entry"}.`);
      }
    }
  }
  return Object.freeze({ ok: errors.length === 0, errors: Object.freeze(errors) });
}

export function planUpdate({ currentManifest, targetManifest, userDataPaths = [] } = {}) {
  const currentCheck = verifyReleaseManifest(currentManifest);
  const targetCheck = verifyReleaseManifest(targetManifest);
  if (!currentCheck.ok || !targetCheck.ok) {
    return Object.freeze({
      ok: false,
      safeToApply: false,
      errors: Object.freeze([...currentCheck.errors, ...targetCheck.errors]),
      backupRequired: true,
      changes: Object.freeze({ toAdd: Object.freeze([]), toUpdate: Object.freeze([]), toRemove: Object.freeze([]) }),
      protectedSkipped: Object.freeze([])
    });
  }

  const currentMap = new Map(currentManifest.files.map(f => [normalizeRelPath(f.path), f.sha256.toLowerCase()]));
  const targetMap = new Map(targetManifest.files.map(f => [normalizeRelPath(f.path), f.sha256.toLowerCase()]));

  const toAdd = [];
  const toUpdate = [];
  const toRemove = [];
  const protectedSkipped = [];

  for (const [path, sha256] of targetMap) {
    if (isProtectedUserPath(path, userDataPaths)) {
      protectedSkipped.push(path);
      continue;
    }
    if (!currentMap.has(path)) toAdd.push(path);
    else if (currentMap.get(path) !== sha256) toUpdate.push(path);
  }
  for (const [path] of currentMap) {
    if (!targetMap.has(path)) {
      if (isProtectedUserPath(path, userDataPaths)) protectedSkipped.push(path);
      else toRemove.push(path);
    }
  }

  return Object.freeze({
    ok: true,
    safeToApply: true,
    fromVersion: currentManifest.version,
    toVersion: targetManifest.version,
    backupRequired: toUpdate.length > 0 || toRemove.length > 0,
    changes: Object.freeze({
      toAdd: Object.freeze(toAdd.sort()),
      toUpdate: Object.freeze(toUpdate.sort()),
      toRemove: Object.freeze(toRemove.sort())
    }),
    protectedSkipped: Object.freeze([...new Set(protectedSkipped)].sort())
  });
}

export async function createRollbackSnapshot({ version, files = [], readFile, writeFile, createdAt = () => new Date().toISOString() } = {}) {
  if (typeof readFile !== "function" || typeof writeFile !== "function") {
    throw new Error("readFile and writeFile callbacks are required to create a rollback snapshot.");
  }
  const entries = [];
  for (const rawPath of files) {
    const safePath = normalizeRelPath(rawPath);
    if (!safePath) throw new Error(`Refusing to snapshot unsafe path: ${String(rawPath || "")}`);
    const content = await readFile(safePath);
    const sha256 = computeFileSha256(content);
    await writeFile(safePath, content);
    entries.push(Object.freeze({ path: safePath, sha256 }));
  }
  return Object.freeze({
    version: String(version || "0.0.0"),
    createdAt: createdAt(),
    files: Object.freeze(entries)
  });
}

export async function verifyRollbackSnapshot({ snapshot, readBackupFile } = {}) {
  if (!snapshot || !Array.isArray(snapshot.files) || typeof readBackupFile !== "function") {
    return Object.freeze({ ok: false, mismatches: Object.freeze(["invalid-snapshot"]) });
  }
  const mismatches = [];
  for (const entry of snapshot.files) {
    try {
      const content = await readBackupFile(entry.path);
      const actual = computeFileSha256(content);
      if (actual.toLowerCase() !== String(entry.sha256 || "").toLowerCase()) {
        mismatches.push(entry.path);
      }
    } catch {
      mismatches.push(entry.path);
    }
  }
  return Object.freeze({ ok: mismatches.length === 0, mismatches: Object.freeze(mismatches) });
}
