/**
 * Bounded, local-only task history.
 *
 * Persists generic lifecycle metadata only. Prompts, task titles, summaries,
 * tool names, arguments, outputs and credentials are intentionally excluded.
 * Recovery marks unfinished work interrupted; it never resumes execution.
 */
const VERSION = 1;
const STORAGE_KEY = "oracle:task-journal:v1";
const MAX_SERIALIZED_CHARS = 256_000;
const MAX_TASKS_HARD_LIMIT = 500;
const MAX_STEPS = 8;
const ID_PATTERN = /^task-[a-z0-9-]{1,48}$/i;
const STATUSES = new Set([
  "queued", "running", "paused", "waiting-approval", "interrupted",
  "completed", "denied", "failed", "cancelled"
]);
const RECOVERABLE = new Set(["queued", "running", "paused", "waiting-approval"]);
const NEEDS_APPROVAL = new Set(["waiting-approval", "interrupted"]);
const RECORD_KEYS = new Set([
  "id", "title", "status", "createdAt", "updatedAt", "step", "totalSteps", "requiresApproval"
]);
const TRANSITIONS = Object.freeze({
  queued: new Set(["running", "cancelled", "interrupted"]),
  running: new Set(["paused", "waiting-approval", "interrupted", "completed", "denied", "failed", "cancelled"]),
  paused: new Set(["running", "interrupted", "cancelled"]),
  "waiting-approval": new Set(["running", "interrupted", "denied", "cancelled"]),
  interrupted: new Set(["queued", "cancelled"]),
  completed: new Set(),
  denied: new Set(),
  failed: new Set(),
  cancelled: new Set()
});

function validProgress(step, totalSteps) {
  return Number.isInteger(step) && step >= 0 && step <= MAX_STEPS &&
    Number.isInteger(totalSteps) && totalSteps >= 0 && totalSteps <= MAX_STEPS &&
    (totalSteps === 0 ? step === 0 : step <= totalSteps);
}

function freezeRecord(record) {
  return Object.freeze({ ...record });
}

function normalizeRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const keys = Object.keys(value);
  if (keys.length !== RECORD_KEYS.size || keys.some(key => !RECORD_KEYS.has(key))) return null;
  const { id, title, status, createdAt, updatedAt, step, totalSteps, requiresApproval } = value;
  if (typeof id !== "string" || !ID_PATTERN.test(id) ||
      title !== "ORACLE task" || !STATUSES.has(status) ||
      !Number.isFinite(createdAt) || createdAt < 0 ||
      !Number.isFinite(updatedAt) || updatedAt < createdAt ||
      !validProgress(step, totalSteps) || typeof requiresApproval !== "boolean" ||
      requiresApproval !== NEEDS_APPROVAL.has(status)) return null;
  return { id, title, status, createdAt, updatedAt, step, totalSteps, requiresApproval };
}

export function createTaskJournal({
  storage,
  key = STORAGE_KEY,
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
  const numericLimit = Number(maxEntries);
  const limit = Number.isFinite(numericLimit)
    ? Math.max(1, Math.min(MAX_TASKS_HARD_LIMIT, Math.floor(numericLimit)))
    : 100;
  let lastWriteFailed = false;

  function clock() {
    let value;
    try { value = Number(now()); } catch { return null; }
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  function read() {
    if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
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
      if (normalized.some(record => !record)) return { records: [], writable: false, corrupt: true };
      const ids = new Set();
      for (const record of normalized) {
        if (ids.has(record.id)) return { records: [], writable: false, corrupt: true };
        ids.add(record.id);
      }
      return {
        records: normalized.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, limit),
        writable: true,
        corrupt: false
      };
    } catch {
      return { records: [], writable: false, corrupt: true };
    }
  }

  function write(records) {
    const snapshot = [...records].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, limit);
    const serialized = JSON.stringify({ version: VERSION, records: snapshot });
    if (serialized.length > MAX_SERIALIZED_CHARS || !storage || typeof storage.setItem !== "function") {
      lastWriteFailed = true;
      return false;
    }
    try { storage.setItem(key, serialized); lastWriteFailed = false; return true; }
    catch { lastWriteFailed = true; return false; }
  }

  function create(input = {}) {
    const current = read();
    if (!current.writable || !input || typeof input !== "object" || Array.isArray(input)) return null;
    const allowed = new Set(["id", "status", "step", "totalSteps"]);
    if (Object.keys(input).some(keyName => !allowed.has(keyName))) return null;
    const timestamp = clock();
    if (timestamp === null || typeof input.id !== "string" || !ID_PATTERN.test(input.id)) return null;
    if (current.records.some(record => record.id === input.id)) return null;
    const status = input.status ?? "queued";
    const step = input.step ?? 0;
    const totalSteps = input.totalSteps ?? 0;
    if (!["queued", "waiting-approval"].includes(status) || !validProgress(step, totalSteps)) return null;
    const record = normalizeRecord({
      id: input.id,
      title: "ORACLE task",
      status,
      createdAt: timestamp,
      updatedAt: timestamp,
      step,
      totalSteps,
      requiresApproval: NEEDS_APPROVAL.has(status)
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
    const allowed = new Set(["status", "step"]);
    if (Object.keys(patch).some(keyName => !allowed.has(keyName))) return null;
    const index = current.records.findIndex(record => record.id === id);
    if (index < 0) return null;
    const previous = current.records[index];
    const timestamp = clock();
    if (timestamp === null) return null;
    const status = patch.status === undefined ? previous.status : patch.status;
    const step = patch.step === undefined ? previous.step : patch.step;
    const totalSteps = previous.totalSteps;
    if (!STATUSES.has(status) ||
        (status !== previous.status && !TRANSITIONS[previous.status].has(status)) ||
        !validProgress(step, totalSteps) || step < previous.step) return null;
    const next = normalizeRecord({
      ...previous,
      status,
      updatedAt: Math.max(previous.updatedAt, timestamp),
      step,
      totalSteps,
      requiresApproval: NEEDS_APPROVAL.has(status)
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
    const records = current.records.map(record => {
      if (!RECOVERABLE.has(record.status)) return record;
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
    try { storage.removeItem(key); lastWriteFailed = false; return true; }
    catch { return false; }
  }

  function health() {
    const current = read();
    return Object.freeze({
      available: current.writable && !lastWriteFailed,
      corrupt: current.corrupt,
      count: current.records.length,
      version: VERSION
    });
  }

  return Object.freeze({
    create, get, list, update, recoverInterrupted, remove, clear, health,
    maxEntries: limit
  });
}

export const TASK_JOURNAL_STATUSES = Object.freeze([...STATUSES]);
