import { createTaskManager } from "../../src/agents/task-manager.js";

/**
 * Bridges the existing task-manager event callback to the local task journal.
 *
 * Pass the returned onEvent function to createTaskManager({ onEvent }).
 * This observer records metadata only; it never executes, resumes, approves,
 * pauses, or cancels a task.
 */
const TASK_ID = /^task-[a-z0-9-]{1,48}$/i;
const TOOL_NAME = /^[a-z][a-z0-9._-]{1,48}$/i;
const EVENT_TYPES = new Set([
  "created", "started", "approval-required", "approval-granted", "approval-denied",
  "step-started", "step-completed", "step-failed", "pause-requested", "paused",
  "resumed", "cancel-requested", "cancelled", "completed", "denied", "failed"
]);
const EVENT_STATUSES = new Set([
  "queued", "waiting-approval", "running", "pause-requested", "paused",
  "cancelling", "cancelled", "completed", "denied", "failed"
]);

const EXPECTED_STATUSES = Object.freeze({
  created: new Set(["queued", "waiting-approval"]),
  started: new Set(["running"]),
  "approval-required": new Set(["waiting-approval"]),
  "approval-granted": new Set(["running"]),
  "approval-denied": new Set(["waiting-approval"]),
  "step-started": new Set(["running"]),
  "step-completed": new Set(["running"]),
  "step-failed": new Set(["running"]),
  "pause-requested": new Set(["pause-requested"]),
  paused: new Set(["paused"]),
  resumed: new Set(["running"]),
  "cancel-requested": new Set(["cancelling"]),
  cancelled: new Set(["cancelled"]),
  completed: new Set(["completed"]),
  denied: new Set(["denied"]),
  failed: new Set(["failed"])
});

const STATUS_BY_EVENT = Object.freeze({
  started: "running",
  "approval-required": "waiting-approval",
  "approval-granted": "running",
  "approval-denied": "denied",
  "step-started": "running",
  "step-completed": "running",
  "step-failed": "running",
  paused: "paused",
  resumed: "running",
  cancelled: "cancelled",
  completed: "completed",
  denied: "denied",
  failed: "failed"
});

function validEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) return false;
  const allowedKeys = new Set(["taskId", "eventId", "type", "status", "totalSteps", "step", "tool"]);
  if (Object.keys(event).some(key => !allowedKeys.has(key))) return false;
  return typeof event.taskId === "string" && TASK_ID.test(event.taskId) &&
    Number.isSafeInteger(event.eventId) && event.eventId > 0 &&
    EVENT_TYPES.has(event.type) && EVENT_STATUSES.has(event.status) &&
    EXPECTED_STATUSES[event.type]?.has(event.status) === true &&
    Number.isInteger(event.totalSteps) && event.totalSteps >= 1 && event.totalSteps <= 8 &&
    (event.step === undefined || Number.isInteger(event.step) && event.step >= 1 && event.step <= event.totalSteps) &&
    (event.tool === undefined || typeof event.tool === "string" && TOOL_NAME.test(event.tool));
}

export function createTaskJournalEventSink({ journal, maxTrackedTasks = 500 } = {}) {
  if (!journal || typeof journal.create !== "function" || typeof journal.get !== "function" ||
      typeof journal.update !== "function") {
    throw new TypeError("A compatible task journal is required.");
  }
  if (!Number.isInteger(maxTrackedTasks) || maxTrackedTasks < 1 || maxTrackedTasks > 5000) {
    throw new TypeError("Tracked task limit must be between 1 and 5000.");
  }

  const lastEventIds = new Map();

  function handle(event) {
    if (!validEvent(event)) return false;
    const previousEventId = lastEventIds.get(event.taskId) ?? 0;
    if (event.eventId <= previousEventId) return false;

    let record = journal.get(event.taskId);
    if (event.type === "created") {
      if (record) return false;
      record = journal.create({
        id: event.taskId,
        title: "ORACLE task",
        status: event.status === "waiting-approval" ? "waiting-approval" : "queued",
        totalSteps: event.totalSteps
      });
      if (!record) return false;
    } else if (!record) {
      return false;
    } else {
      // The observer's bounded event-ID cache can evict old task IDs. Keep
      // persisted progress monotonic even if a delayed event arrives later.
      if (record.totalSteps !== event.totalSteps) return false;
      if ((event.type === "step-started" || event.type === "step-completed") &&
          event.step !== undefined && event.step < record.step) return false;
      const patch = {};
      const nextStatus = STATUS_BY_EVENT[event.type];
      if (nextStatus) patch.status = nextStatus;
      if (["step-started", "step-completed"].includes(event.type) && event.step !== undefined) {
        patch.step = event.step;
      }
      if (Object.keys(patch).length) {
        record = journal.update(event.taskId, patch);
        if (!record) return false;
      }
    }

    lastEventIds.set(event.taskId, event.eventId);
    if (lastEventIds.size > maxTrackedTasks) {
      const oldest = lastEventIds.keys().next().value;
      lastEventIds.delete(oldest);
    }
    return true;
  }

  return Object.freeze({
    handle,
    onEvent(event) { handle(event); }
  });
}

/**
 * Compose the existing task manager with the local journal observer.
 * This is opt-in: callers must explicitly use this factory.
 */
export function createJournaledTaskManager({
  orchestrator,
  journal,
  maxTasks = 100,
  maxTrackedTasks = 500
} = {}) {
  const sink = createTaskJournalEventSink({ journal, maxTrackedTasks });
  const manager = createTaskManager({ orchestrator, maxTasks, onEvent: sink.onEvent });
  return Object.freeze({ manager, sink });
}
