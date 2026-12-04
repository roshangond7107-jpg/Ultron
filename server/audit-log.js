import { constants } from "node:fs";
import fs from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MODULE_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const MAX_SUMMARY_LENGTH = 500;
const SECRET_ASSIGNMENT = /((?:api[_-]?key|token|secret|password|passcode|otp|authorization)\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi;

export const DEFAULT_AUDIT_LOG_PATH = resolve(MODULE_DIRECTORY, "..", ".oracle-local", "audit.jsonl");

function requiredText(field, value, limit) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError(field + " must be a non-empty string.");
  }
  return value.replace(/[\r\n\t]/g, " ").replace(/\s+/g, " ").trim().slice(0, limit);
}

function redactSummary(value) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw new TypeError("argsSummary must be a string.");
  return value
    .replace(/[\r\n\t]/g, " ")
    .replace(/Bearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(SECRET_ASSIGNMENT, "$1[REDACTED]")
    .replace(/([A-Z]:[\\/]+Users[\\/])[^\\/\s]+/gi, "$1[REDACTED]")
    .replace(/(\/Users\/)[^/\s]+/g, "$1[REDACTED]")
    .replace(/\b[A-F0-9]{32,}\b/gi, "[REDACTED_TOKEN]")
    .replace(/\b\d{6,}\b/g, "[REDACTED_NUMBER]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_SUMMARY_LENGTH);
}

function toTimestamp(now) {
  const value = now();
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("now must return a valid date.");
  return date.toISOString();
}

export function createAuditLog({
  path = DEFAULT_AUDIT_LOG_PATH,
  now = () => new Date()
} = {}) {
  const filePath = resolve(path);
  if (typeof now !== "function") throw new TypeError("now must be a function.");

  async function appendRecord(event = {}) {
    if (!event || typeof event !== "object" || Array.isArray(event)) {
      throw new TypeError("Audit record must be an object.");
    }

    const record = {
      time: toTimestamp(now),
      actor: requiredText("actor", event.actor, 80),
      tool: requiredText("tool", event.tool, 120),
      argsSummary: redactSummary(event.argsSummary),
      result: redactSummary(requiredText("result", event.result, 160)).slice(0, 160)
    };
    const line = JSON.stringify(record) + "\n";
    const directory = dirname(filePath);
    await fs.mkdir(directory, { recursive: true, mode: 0o700 });

    const directoryInfo = await fs.lstat(directory);
    if (!directoryInfo.isDirectory() || directoryInfo.isSymbolicLink()) {
      throw new Error("Audit log directory must be a regular local directory.");
    }

    try {
      const existingFile = await fs.lstat(filePath);
      if (!existingFile.isFile() || existingFile.isSymbolicLink()) {
        throw new Error("Audit log path must be a regular file.");
      }
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }

    const flags = constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND | (constants.O_NOFOLLOW || 0);
    const handle = await fs.open(filePath, flags, 0o600);
    try {
      if (!(await handle.stat()).isFile()) throw new Error("Audit log path must be a regular file.");
      await handle.writeFile(line, { encoding: "utf8" });
    } finally {
      await handle.close();
    }
    return Object.freeze({ ok: true });
  }

  let queue = Promise.resolve();
  function append(event) {
    const operation = queue.then(() => appendRecord(event));
    queue = operation.catch(() => {});
    return operation;
  }

  return Object.freeze({ append, path: filePath });
}
