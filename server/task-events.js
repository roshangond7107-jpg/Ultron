const TASK_ID = /^task-[a-z0-9-]{1,48}$/i;
const TOOL_NAME = /^[a-z][a-z0-9._-]{1,48}$/i;
const TYPES = new Set([
  "created", "started", "approval-required", "approval-granted", "approval-denied",
  "step-started", "step-completed", "step-failed", "pause-requested", "paused",
  "resumed", "cancel-requested", "cancelled", "completed", "denied", "failed"
]);
const STATUSES = new Set([
  "queued", "waiting-approval", "running", "pause-requested", "paused", "cancelling",
  "cancelled", "completed", "denied", "failed"
]);

export function isValidTaskEventId(id) {
  return typeof id === "string" && TASK_ID.test(id);
}

export function isValidTaskProgressEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) return false;
  const keys = Object.keys(event);
  if (keys.some(key => !["type", "status", "step", "totalSteps", "tool"].includes(key)) ||
      !Object.prototype.hasOwnProperty.call(event, "type") || !Object.prototype.hasOwnProperty.call(event, "status") ||
      !Object.prototype.hasOwnProperty.call(event, "totalSteps")) return false;
  if (!TYPES.has(event.type) || !STATUSES.has(event.status) || !Number.isInteger(event.totalSteps) ||
      event.totalSteps < 1 || event.totalSteps > 8) return false;
  if (event.step !== undefined && (!Number.isInteger(event.step) || event.step < 1 || event.step > event.totalSteps)) return false;
  if (event.tool !== undefined && (typeof event.tool !== "string" || !TOOL_NAME.test(event.tool))) return false;
  return true;
}

export function createTaskEventHub({ maxTasks = 128, maxEventsPerTask = 100 } = {}) {
  if (!Number.isInteger(maxTasks) || maxTasks < 1 || maxTasks > 2048) throw new TypeError("Invalid task event capacity.");
  if (!Number.isInteger(maxEventsPerTask) || maxEventsPerTask < 1 || maxEventsPerTask > 1000) throw new TypeError("Invalid task event history limit.");
  const tasks = new Map();

  function bucketFor(id) {
    let bucket = tasks.get(id);
    if (bucket) return bucket;
    if (tasks.size >= maxTasks) {
      const evictable = [...tasks.entries()].find(([, candidate]) => candidate.listeners.size === 0);
      if (!evictable) return null;
      tasks.delete(evictable[0]);
    }
    bucket = { events: [], listeners: new Set(), nextId: 1, touched: Date.now() };
    tasks.set(id, bucket);
    return bucket;
  }

  function publish(id, event) {
    if (!isValidTaskEventId(id) || !isValidTaskProgressEvent(event)) return false;
    const bucket = bucketFor(id);
    if (!bucket) return false;
    const stored = Object.freeze({
      id: bucket.nextId++,
      taskId: id,
      time: new Date().toISOString(),
      ...event
    });
    bucket.events.push(stored);
    if (bucket.events.length > maxEventsPerTask) bucket.events.shift();
    bucket.touched = Date.now();
    for (const listener of bucket.listeners) {
      try { listener(stored); } catch {}
    }
    return true;
  }

  function subscribe(id, lastEventId = 0, listener) {
    if (!isValidTaskEventId(id) || !Number.isSafeInteger(lastEventId) || lastEventId < 0 || typeof listener !== "function") return null;
    const bucket = bucketFor(id);
    if (!bucket) return null;
    bucket.touched = Date.now();
    for (const event of bucket.events) {
      if (event.id > lastEventId) {
        try { listener(event); } catch {}
      }
    }
    bucket.listeners.add(listener);
    let active = true;
    return Object.freeze({
      unsubscribe() {
        if (!active) return;
        active = false;
        bucket.listeners.delete(listener);
        bucket.touched = Date.now();
      }
    });
  }

  return Object.freeze({ publish, subscribe });
}
