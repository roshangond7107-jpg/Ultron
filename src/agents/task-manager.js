const TOOL_NAME = /^[a-z][a-z0-9._-]{1,48}$/i;

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

function taskId(sequence) {
  return "task-" + Date.now().toString(36) + "-" + sequence.toString(36);
}

export function createTaskManager({ orchestrator, onEvent = null, maxTasks = 100 } = {}) {
  if (!orchestrator || typeof orchestrator.execute !== "function") {
    throw new TypeError("An agent orchestrator is required.");
  }
  if (onEvent !== null && typeof onEvent !== "function") throw new TypeError("Task event listener must be a function.");
  if (!Number.isInteger(maxTasks) || maxTasks < 1 || maxTasks > 1000) throw new TypeError("Task limit must be between 1 and 1000.");

  const tasks = new Map();
  let sequence = 0;

  function snapshot(task) {
    return Object.freeze({
      id: task.id,
      status: task.status,
      completedSteps: task.completedSteps,
      stepCount: task.plan.steps.length,
      activeStep: task.activeStep,
      pauseRequested: task.pauseRequested,
      pendingApproval: task.pendingApproval ? Object.freeze({ ...task.pendingApproval }) : null
    });
  }

  function emit(task, type, details = {}) {
    const event = Object.freeze({
      taskId: task.id,
      eventId: ++task.eventId,
      type,
      status: task.status,
      ...(Number.isInteger(details.step) ? { step: details.step } : {}),
      totalSteps: task.plan.steps.length,
      ...(typeof details.tool === "string" && TOOL_NAME.test(details.tool) ? { tool: details.tool } : {})
    });
    try { Promise.resolve(onEvent?.(event)).catch(() => {}); } catch {}
  }

  function lookup(id) {
    const task = tasks.get(id);
    if (!task) throw new Error("Unknown task.");
    return task;
  }

  function pruneFinished() {
    if (tasks.size < maxTasks) return true;
    for (const [id, task] of tasks) {
      if (["completed", "cancelled", "denied", "failed"].includes(task.status)) {
        tasks.delete(id);
        if (tasks.size < maxTasks) return true;
      }
    }
    return false;
  }

  async function checkpoint(task) {
    if (task.controller.signal.aborted) return false;
    if (!task.pauseRequested) return true;
    task.status = "paused";
    emit(task, "paused", { step: task.activeStep || undefined });
    task.pauseGate = deferred();
    await task.pauseGate.promise;
    task.pauseGate = null;
    return !task.controller.signal.aborted;
  }

  async function requestApproval(task, request) {
    const gate = deferred();
    task.status = "waiting-approval";
    task.pendingApproval = { id: request.id, message: request.message, step: request.step };
    task.stepApprovals.set(request.id, gate);
    emit(task, "approval-required", { step: request.step });
    const approved = await gate.promise;
    task.stepApprovals.delete(request.id);
    task.pendingApproval = null;
    if (!task.controller.signal.aborted && approved) task.status = "running";
    return approved;
  }

  async function run(task) {
    try {
      if (!task.planApproved) {
        task.status = "waiting-approval";
        task.pendingApproval = { id: "plan", message: "Approve this task plan.", step: 0 };
        emit(task, "approval-required");
        const approved = await task.planApproval.promise;
        task.pendingApproval = null;
        if (!approved) {
          task.status = task.controller.signal.aborted ? "cancelled" : "denied";
          emit(task, task.status);
          return snapshot(task);
        }
        task.planApproved = true;
      }
      if (task.controller.signal.aborted) {
        task.status = "cancelled";
        emit(task, "cancelled");
        return snapshot(task);
      }
      task.status = "running";
      emit(task, "started");
      const result = await orchestrator.execute(task.plan, {
        approved: true,
        signal: task.controller.signal,
        verifyStep: task.verifyStep,
        completedKeys: task.completedKeys,
        delay: task.delay,
        checkpoint: () => checkpoint(task),
        requestApproval: request => requestApproval(task, request),
        onProgress: event => {
          if (Number.isInteger(event.step)) task.activeStep = event.step;
          if (event.type === "step-completed") task.completedSteps = Math.max(task.completedSteps, event.step);
          if (["step-started", "step-completed", "step-failed", "step-retrying"].includes(event.type)) {
            task.status = "running";
            emit(task, event.type, { step: event.step, tool: event.tool });
          } else if (["approval-required", "approval-granted", "approval-denied"].includes(event.type) && event.type !== "approval-required") {
            emit(task, event.type, { step: event.step });
          }
        }
      });
      if (task.controller.signal.aborted || result.status === "cancelled") task.status = "cancelled";
      else if (result.status === "completed") task.status = "completed";
      else if (result.status === "denied") task.status = "denied";
      else task.status = "failed";
      task.finalResult = Object.freeze({ status: result.status, completed: result.completed });
      emit(task, task.status);
      return snapshot(task);
    } catch {
      task.status = task.controller.signal.aborted ? "cancelled" : "failed";
      task.finalResult = Object.freeze({ status: task.status, completed: task.completedSteps });
      emit(task, task.status);
      return snapshot(task);
    }
  }

  return Object.freeze({
    start(plan, { approved = false, idempotencyKey = null, verifyStep = null, completedKeys = null, delay } = {}) {
      if (!plan || !Array.isArray(plan.steps) || !plan.steps.length || plan.steps.length > 8) {
        throw new TypeError("A task requires a valid plan of 1 to 8 steps.");
      }
      if (typeof approved !== "boolean") throw new TypeError("Initial approval must be a boolean.");
      const cleanKey = typeof idempotencyKey === "string" && idempotencyKey.trim() ? idempotencyKey.trim() : null;
      if (cleanKey) {
        const existing = [...tasks.values()].find(item =>
          item.idempotencyKey === cleanKey &&
          !["cancelled", "denied", "failed"].includes(item.status)
        );
        if (existing) {
          return Object.freeze({ ...snapshot(existing), deduplicated: true });
        }
      }
      if (!pruneFinished()) throw new Error("Too many active tasks.");
      const task = {
        id: taskId(++sequence), plan, status: approved ? "queued" : "waiting-approval",
        idempotencyKey: cleanKey, verifyStep, completedKeys, delay,
        completedSteps: 0, activeStep: null, pauseRequested: false, pauseGate: null,
        pendingApproval: null, stepApprovals: new Map(), planApproval: deferred(), planApproved: approved,
        controller: new AbortController(), eventId: 0, finalResult: null
      };
      if (!approved) task.pendingApproval = { id: "plan", message: "Approve this task plan.", step: 0 };
      tasks.set(task.id, task);
      emit(task, "created");
      task.completion = run(task);
      return snapshot(task);
    },
    approve(id) {
      const task = lookup(id);
      if (task.pendingApproval?.id !== "plan" || task.controller.signal.aborted) return false;
      task.planApproval.resolve(true);
      return true;
    },
    deny(id) {
      const task = lookup(id);
      if (task.pendingApproval?.id !== "plan" || task.controller.signal.aborted) return false;
      task.planApproval.resolve(false);
      return true;
    },
    approveStep(id, approvalId, approved = true) {
      const task = lookup(id);
      if (typeof approved !== "boolean") throw new TypeError("Approval decision must be a boolean.");
      const gate = task.stepApprovals.get(approvalId);
      if (!gate || task.controller.signal.aborted) return false;
      if (approved) {
        task.status = "running";
      }
      gate.resolve(approved);
      return true;
    },
    pause(id) {
      const task = lookup(id);
      if (["completed", "cancelled", "denied", "failed", "cancelling"].includes(task.status)) return snapshot(task);
      if (!task.pauseRequested) {
        task.pauseRequested = true;
        if (task.status === "running" || task.status === "queued") task.status = "pause-requested";
        emit(task, "pause-requested", { step: task.activeStep || undefined });
      }
      return snapshot(task);
    },
    resume(id) {
      const task = lookup(id);
      if (!task.pauseRequested && task.status !== "paused") return snapshot(task);
      task.pauseRequested = false;
      if (task.status === "paused") {
        task.status = "running";
        task.pauseGate?.resolve();
      } else if (task.status === "pause-requested") {
        // The task has not reached a checkpoint yet; clear the pending pause
        // and restore the visible state so it does not remain stuck.
        task.status = "running";
      }
      emit(task, "resumed", { step: task.activeStep || undefined });
      return snapshot(task);
    },
    cancel(id) {
      const task = lookup(id);
      if (["completed", "cancelled", "denied", "failed"].includes(task.status)) return snapshot(task);
      if (!task.controller.signal.aborted) {
        task.status = "cancelling";
        task.controller.abort();
        task.planApproval.resolve(false);
        for (const gate of task.stepApprovals.values()) gate.resolve(false);
        task.pauseGate?.resolve();
        emit(task, "cancel-requested", { step: task.activeStep || undefined });
      }
      return snapshot(task);
    },
    get(id) { return snapshot(lookup(id)); },
    list() { return Object.freeze([...tasks.values()].map(snapshot)); },
    async wait(id) {
      const task = lookup(id);
      await task.completion;
      return snapshot(task);
    }
  });
}
