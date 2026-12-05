/**
 * Local-only task journal for resumable ORACLE workflows.
 *
 * Stores bounded task metadata only. It deliberately never persists prompts,
 * tool inputs, tool outputs, credentials, or arbitrary checkpoint payloads.
 * Recovery marks in-flight work as interrupted; it never resumes execution.
 */

const VERSION = 1;
const MAX_SERIALIZED_CHARS = 256_000;
const MAX_TASKS_HARD_LIMIT = 500;
const MAX_STEPS = 10_000;
const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,79}$/;
const STATUSES = new Set([
  "queued",
  "running",
  "paused",
  "waiting-approval",
  "interrupted",
  "completed",
  "denied",
  "failed",
  "cancelled"
]);
const TERMINAL = new Set(["completed", "denied", "failed", "cancelled"]);
const TRANSITIONS = Object.freeze({
  queued: new Set(["running", "cancelled"]),
  running: new Set(["paused", "waiting-approval", "interrupted", "completed", "failed", "cancelled"]),
  paused: new Set(["queued", "running", "cancelled"]),
  "waiting-approval": new Set(["queued", "running", "denied", "cancelled"]),
  interrupted: new Set(["queued", "cancelled"]),
  completed: new Set(),
  denied: new Set(),
  failed: new Set(),
  cancelled: new Set()
});

function cleanText(value, limit) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, limit);
}

function validCount(value, maximum = MAX_STEPS) {
  return Number.isInteger(value) && value >= 0 && value <= maximum;
}

function freezeRecord(record) {
  return Object.freeze({ ...record });
}

function normalizeRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { id, status, createdAt, updatedAt, step, totalSteps, requiresApproval } = value;
  const title = cleanText(value.title, 120);
  const summary = cleanText(value.summary, 240);
  if (typeof id !== "string" || !ID_PATTERN.test(id) || !STATUSES.has(status) ||
      !title || !Number.isFinite(createdAt) || createdAt < 0 ||
      !Number.isFinite(updatedAt) || updatedAt < createdAt ||
      !validCount(step) || !validCount(totalSteps) ||
      (totalSteps === 0 ? step !== 0 : step > totalSteps) ||
      typeof requiresApproval !== "boolean") return null;
  return {
    id,
    title,
    summary,
    status,
    createdAt,
    updatedAt,
    step,
    totalSteps,
    requiresApproval: status === "waiting-approval" ? true : requiresApproval
  };
}

export function createTaskJournal({
  storage,
  key = "oracle:task-journal:v1",
  maxEntries = 100,
  now = () => Date.now()
} = {}) {
  if (storage === undefined) {
    try { storage = globalThis.localStorage; } catch { storage = null; }
  }
  if (typeof key !== "string" || !key.trim() || key.length > 160) {
    throw new TypeError("A valid task-journal storage key is required.");
  }
  if (typeof now !== "function") throw new TypeError("The journal clock must be a function.");
  const limit = Math.max(1, Math.min(MAX_TASKS_HARD_LIMIT, Math.floor(Number(maxEntries) || 100)));

  function clock() {
    let value;
    try { value = Number(now()); } catch { return null; }
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  function read() {
    if (!storage || typeof storage.getItem !== "function") {
      return { records: [], writable: false, corrupt: false };
    }
    let raw;
    try { raw = storage.getItem(key); }
    catch { return { records: [], writable: false, corrupt: false }; }
    if (raw === null || raw === undefined || raw === "") {
      return { records: [], writable: true, corrupt: false };
    }
    if (typeof raw !== "string" || raw.length > MAX_SERIALIZED_CHARS) {
      return { records: [], writable: false, corrupt: true };
    }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== VERSION || !Array.isArray(parsed.records)) {
        return { records: [], writable: false, corrupt: true };
      }
      const normalized = parsed.records.map(normalizeRecord);
      if (normalized.some(record => !record)) {
        return { records: [], writable: false, corrupt: true };
      }
      const ids = new Set();
      for (const record of normalized) {
        if (ids.has(record.id)) return { records: [], writable: false, corrupt: true };
        ids.add(record.id);
      }
      const records = normalized
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, limit);
      return { records, writable: true, corrupt: false };
    } catch {
      return { records: [], writable: false, corrupt: true };
    }
  }

  function write(records) {
    const snapshot = [...records]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, limit);
    const serialized = JSON.stringify({ version: VERSION, records: snapshot });
    if (serialized.length > MAX_SERIALIZED_CHARS || !storage || typeof storage.setItem !== "function") return false;
    try { storage.setItem(key, serialized); return true; }
    catch { return false; }
  }

  function create(input = {}) {
    const current = read();
    if (!current.writable || !input || typeof input !== "object" || Array.isArray(input)) return null;
    const timestamp = clock();
    if (timestamp === null || typeof input.id !== "string" || !ID_PATTERN.test(input.id)) return null;
    if (current.records.some(record => record.id === input.id)) return null;
    if (input.status !== undefined && !["queued", "waiting-approval"].includes(input.status)) return null;
    const record = normalizeRecord({
      id: input.id,
      title: input.title,
      summary: input.summary ?? "",
      status: input.status ?? "queued",
      createdAt: timestamp,
      updatedAt: timestamp,
      step: input.step ?? 0,
      totalSteps: input.totalSteps ?? 0,
      requiresApproval: input.status === "waiting-approval"
    });
    if (!record || !write([...current.records, record])) return null;
    return freezeRecord(record);
  }

  function get(id) {
    if (typeof id !== "string") return null;
    const record = read().records.find(item => item.id === id);
    return record ? freezeRecord(record) : null;
  }

  function list({ status } = {}) {
    const records = read().records
      .filter(record => status === undefined || record.status === status)
      .sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt)
      .slice(0, limit)
      .map(freezeRecord);
    return Object.freeze(records);
  }

  function update(id, patch = {}) {
    const current = read();
    if (!current.writable || typeof id !== "string" || !patch ||
        typeof patch !== "object" || Array.isArray(patch)) return null;
    const index = current.records.findIndex(record => record.id === id);
    if (index < 0) return null;
    const previous = current.records[index];
    const timestamp = clock();
    if (timestamp === null) return null;

    const nextStatus = patch.status === undefined ? previous.status : patch.status;
    if (!STATUSES.has(nextStatus)) return null;
    if (nextStatus !== previous.status && !TRANSITIONS[previous.status].has(nextStatus)) return null;
    if (patch.step !== undefined && !validCount(patch.step)) return null;
    if (patch.totalSteps !== undefined && !validCount(patch.totalSteps)) return null;
    if (patch.requiresApproval !== undefined && typeof patch.requiresApproval !== "boolean") return null;

    const next = normalizeRecord({
      ...previous,
      title: patch.title === undefined ? previous.title : cleanText(patch.title, 120),
      summary: patch.summary === undefined ? previous.summary : cleanText(patch.summary, 240),
      status: nextStatus,
      updatedAt: Math.max(previous.updatedAt, timestamp),
      step: patch.step === undefined ? previous.step : patch.step,
      totalSteps: patch.totalSteps === undefined ? previous.totalSteps : patch.totalSteps,
      requiresApproval: nextStatus === "waiting-approval"
        ? true
        : patch.requiresApproval === undefined ? previous.requiresApproval : patch.requiresApproval
    });
    if (!next || !write(current.records.map((record, i) => i === index ? next : record))) return null;
    return freezeRecord(next);
  }

  function recoverInterrupted() {
    const current = read();
    if (!current.writable) return 0;
    const timestamp = clock();
    if (timestamp === null) return 0;
    let changed = 0;
    const recoverable = new Set(["queued", "running", "paused", "waiting-approval"]);
    const records = current.records.map(record => {
      if (!recoverable.has(record.status)) return record;
      changed += 1;
      return {
        ...record,
        status: "interrupted",
        requiresApproval: true,
        updatedAt: Math.max(record.updatedAt, timestamp)
      };
    });
    if (changed && !write(records)) return 0;
    return changed;
  }

  function remove(id) {
    const current = read();
    if (!current.writable || typeof id !== "string") return false;
    const records = current.records.filter(record => record.id !== id);
    if (records.length === current.records.length) return false;
    return write(records);
  }

  function clear() {
    if (!storage || typeof storage.removeItem !== "function") return false;
    try { storage.removeItem(key); return true; }
    catch { return false; }
  }

  function health() {
    const current = read();
    return Object.freeze({
      available: current.writable,
      corrupt: current.corrupt,
      count: current.records.length,
      version: VERSION
    });
  }

  return Object.freeze({
    create,
    get,
    list,
    update,
    recoverInterrupted,
    remove,
    clear,
    health,
    maxEntries: limit
  });
}

export const TASK_JOURNAL_STATUSES = Object.freeze([...STATUSES]);
export const TASK_JOURNAL_TERMINAL_STATUSES = Object.freeze([...TERMINAL]);
