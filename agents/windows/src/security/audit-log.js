import { createHash } from "node:crypto";
import { appendFile, mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ZERO_HASH = "0".repeat(64);
export const DEFAULT_AUDIT_PATH = resolve(dirname(fileURLToPath(import.meta.url)), "../../logs/audit.jsonl");

export function redactString(value) {
  return String(value ?? "")
    .replace(/Bearer\s+[A-Za-z0-9._~-]+/gi, "Bearer [REDACTED]")
    .replace(/(?:[A-F0-9]{32,})/gi, "[REDACTED_TOKEN]")
    .replace(/([A-Z]:[\\/ ]?Users[\\/])[^\\/\s]+/gi, "$1[REDACTED]")
    .replace(/(\/Users\/)[^/\s]+/g, "$1[REDACTED]")
    .replace(/\b\d{6}\b|\d{8,}/g, "[REDACTED_NUMBER]");
}

export function redactValue(value, key = "") {
  if (/(token|password|passcode|otp|secret|authorization|card|credential)/i.test(key)) return "[REDACTED]";
  if (typeof value === "string") return redactString(value);
  if (Array.isArray(value)) return value.map(item => redactValue(item));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([childKey, child]) => [childKey, redactValue(child, childKey)]));
  }
  return value;
}

function hashPayload(payload) {
  return createHash("sha256").update(JSON.stringify(payload), "utf8").digest("hex");
}

function payloadFromRecord(record) {
  return {
    time: record.time,
    action: record.action,
    result: record.result,
    approval: record.approval === true,
    code: record.code,
    prevHash: record.prevHash
  };
}

function parseLines(text) {
  return text.split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
}

export function createAuditLogger({
  path = DEFAULT_AUDIT_PATH,
  maxBytes = 1024 * 1024,
  maxArchives = 2,
  fs = { appendFile, mkdir, readFile, rename, stat, unlink, writeFile },
  now = () => new Date()
} = {}) {
  if (!Number.isInteger(maxBytes) || maxBytes < 256) throw new Error("maxBytes must be at least 256.");
  if (!Number.isInteger(maxArchives) || maxArchives < 1 || maxArchives > 10) throw new Error("maxArchives must be between 1 and 10.");

  const archivePath = index => `${path}.${index}`;

  async function readFileIfExists(filePath) {
    try { return await fs.readFile(filePath, "utf8"); }
    catch (error) { if (error?.code === "ENOENT") return ""; throw error; }
  }

  async function allRecords() {
    const records = [];
    for (let index = maxArchives; index >= 1; index -= 1) {
      records.push(...parseLines(await readFileIfExists(archivePath(index))));
    }
    records.push(...parseLines(await readFileIfExists(path)));
    return records;
  }

  async function verifyLog() {
    try {
      const records = await allRecords();
      let expectedPrevious = null;
      for (let index = 0; index < records.length; index += 1) {
        const record = records[index];
        if (index === 0 && record && /^[a-f0-9]{64}$/i.test(record.prevHash || "")) expectedPrevious = record.prevHash;
        if (!record || record.prevHash !== expectedPrevious || typeof record.hash !== "string") {
          return { ok: false, records: index, lastHash: expectedPrevious, reason: "Hash chain link is invalid." };
        }
        const expectedHash = hashPayload(payloadFromRecord(record));
        if (record.hash !== expectedHash) {
          return { ok: false, records: index, lastHash: expectedPrevious, reason: "Audit record hash does not match its contents." };
        }
        expectedPrevious = record.hash;
      }
      return { ok: true, records: records.length, lastHash: expectedPrevious, reason: null };
    } catch {
      return { ok: false, records: 0, lastHash: ZERO_HASH, reason: "Audit log could not be parsed or read." };
    }
  }

  async function rotateIfNeeded(nextLineBytes) {
    let currentSize = 0;
    try { currentSize = (await fs.stat(path)).size; }
    catch (error) { if (error?.code !== "ENOENT") throw error; }
    if (currentSize === 0 || currentSize + nextLineBytes <= maxBytes) return;

    try { await fs.unlink(archivePath(maxArchives)); } catch (error) { if (error?.code !== "ENOENT") throw error; }
    for (let index = maxArchives - 1; index >= 1; index -= 1) {
      try { await fs.rename(archivePath(index), archivePath(index + 1)); }
      catch (error) { if (error?.code !== "ENOENT") throw error; }
    }
    try { await fs.rename(path, archivePath(1)); }
    catch (error) { if (error?.code !== "ENOENT") throw error; }
  }

  let queue = Promise.resolve();

  async function appendRecord(event = {}) {
    await fs.mkdir(dirname(path), { recursive: true });
    const verified = await verifyLog();
    if (!verified.ok) throw Object.assign(new Error("Audit log integrity check failed; new actions are blocked."), { code: "AUDIT_TAMPERED" });

    const payload = {
      time: now().toISOString(),
      action: redactString(event.action || "unknown").slice(0, 80),
      result: redactString(event.result || "unknown").slice(0, 40),
      approval: event.approval === true,
      code: redactString(event.code || "OK").slice(0, 40),
      prevHash: verified.lastHash
    };
    const record = { ...payload, hash: hashPayload(payload) };
    const line = JSON.stringify(record) + "\n";
    await rotateIfNeeded(Buffer.byteLength(line));
    await fs.appendFile(path, line, { encoding: "utf8", mode: 0o600 });
    return { ok: true, hash: record.hash };
  }

  function append(event) {
    const operation = queue.then(() => appendRecord(event));
    queue = operation.catch(() => {});
    return operation;
  }

  async function readLast(count = 20) {
    await queue;
    const records = await allRecords();
    const limit = Math.max(1, Math.min(500, Number.isInteger(count) ? count : 20));
    return records.slice(-limit);
  }

  async function exportAudit(destination) {
    await queue;
    const verified = await verifyLog();
    if (!verified.ok) throw Object.assign(new Error("Audit log integrity check failed; export refused."), { code: "AUDIT_TAMPERED" });
    const chunks = [];
    for (let index = maxArchives; index >= 1; index -= 1) chunks.push(await readFileIfExists(archivePath(index)));
    chunks.push(await readFileIfExists(path));
    await fs.writeFile(destination, chunks.join(""), { encoding: "utf8", flag: "wx", mode: 0o600 });
    return { exportedRecords: verified.records };
  }

  return Object.freeze({ append, verifyLog, readLast, exportAudit });
}
