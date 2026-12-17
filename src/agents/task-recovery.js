/**
 * Summarizes durable restart-recovery state from metadata-only task journal records
 * without auto-resuming unconfirmed work or exposing private task inputs.
 */
export function buildRecoveryReport({ journal = null, activeTasks = [], now = () => Date.now() } = {}) {
  const entries = typeof journal?.list === "function" ? journal.list() : [];
  const active = Array.isArray(activeTasks) ? activeTasks : [];
  const counts = {
    total: entries.length,
    running: 0,
    paused: 0,
    waitingApproval: 0,
    interrupted: 0,
    completed: 0,
    failed: 0,
    cancelled: 0,
    denied: 0
  };

  for (const task of active) {
    if (task.status === "running") counts.running += 1;
    else if (task.status === "paused") counts.paused += 1;
    else if (task.status === "waiting-approval") counts.waitingApproval += 1;
  }

  const interruptedTasks = [];
  for (const entry of entries) {
    if (entry.status === "interrupted") {
      counts.interrupted += 1;
      interruptedTasks.push(Object.freeze({
        id: entry.id,
        step: entry.step,
        totalSteps: entry.totalSteps,
        updatedAt: entry.updatedAt,
        requiresApproval: Boolean(entry.requiresApproval),
        message: "Stopped before completion during a reload or restart; confirm whether to dismiss or re-run manually."
      }));
    } else if (entry.status === "completed") counts.completed += 1;
    else if (entry.status === "failed") counts.failed += 1;
    else if (entry.status === "cancelled") counts.cancelled += 1;
    else if (entry.status === "denied") counts.denied += 1;
  }

  return Object.freeze({
    generatedAt: new Date(now()).toISOString(),
    counts: Object.freeze(counts),
    interruptedTasks: Object.freeze(interruptedTasks),
    needsAttention: interruptedTasks.length > 0 || counts.waitingApproval > 0
  });
}

export function acknowledgeInterruptedTasks({ journal, ids = null } = {}) {
  if (!journal || typeof journal.list !== "function" || typeof journal.update !== "function") {
    return 0;
  }
  const targetSet = Array.isArray(ids) ? new Set(ids) : null;
  let updated = 0;
  for (const entry of journal.list()) {
    if (entry.status !== "interrupted") continue;
    if (targetSet && !targetSet.has(entry.id)) continue;
    const res = journal.update(entry.id, { status: "cancelled" });
    if (res) updated += 1;
  }
  return updated;
}
