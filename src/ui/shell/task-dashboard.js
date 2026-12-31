import { mountRoutineBuilderPanel } from "../routine-builder-panel.js";

/**
 * Mounts the local Task Dashboard and Background Task Controls inside #tasksMount.
 * Surfaces running, waiting-approval, paused, and finished tasks plus generic task journal history.
 */
export function mountTaskDashboard({
  mount,
  runtime,
  documentRef = globalThis.document,
  confirmAction = msg => globalThis.confirm?.(msg) ?? false
} = {}) {
  if (!mount || !runtime?.tasks || !documentRef) return null;
  if (mount.dataset?.taskDashboardMounted === "true") return null;
  mount.dataset.taskDashboardMounted = "true";

  const el = (tag, props = {}, children = []) => {
    const node = documentRef.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "dataset" && v && typeof v === "object") Object.assign(node.dataset, v);
      else if (k.startsWith("aria-")) node.setAttribute(k, String(v));
      else node[k] = v;
    }
    for (const child of children) if (child) node.append(child);
    return node;
  };

  const button = (label, handler, cls = "drawer-action") => {
    const btn = el("button", { type: "button", className: cls, textContent: label });
    btn.addEventListener("click", handler);
    return btn;
  };

  const kpiGrid = el("div", { className: "study-stat-grid panel-kpi-grid" });
  const summary = el("p", { className: "study-status-msg", "aria-live": "polite" });
  const activeHost = el("div", { className: "study-list", "aria-label": "Active and recent tasks" });
  const historyHost = el("div", { className: "study-list", "aria-label": "Task journal history" });

  function makeStat(label, val) {
    return el("div", { className: "study-stat" }, [
      el("small", { textContent: label }),
      el("strong", { textContent: String(val) })
    ]);
  }

  function render() {
    const activeTasks = runtime.tasks.list?.() || [];
    const journalHealth = runtime.tasks.historyHealth?.() || { count: 0, writable: false, corrupt: false };
    const historyEntries = runtime.tasks.history?.() || [];

    const runningCount = activeTasks.filter(t => t.status === "running").length;
    const waitingCount = activeTasks.filter(t => t.status === "waiting-approval").length;
    const pausedCount = activeTasks.filter(t => t.status === "paused").length;
    const journalCount = journalHealth.count ?? historyEntries.length;
    kpiGrid.replaceChildren(
      makeStat("SESSION TASKS", activeTasks.length),
      makeStat("RUNNING", runningCount),
      makeStat("AWAITING APPROVAL", waitingCount),
      makeStat("JOURNAL RECORDS", journalCount)
    );
    summary.textContent = `${activeTasks.length} session task(s) · Running: ${runningCount} · Waiting approval: ${waitingCount} · Paused: ${pausedCount} · Journal: ${journalCount} entry(ies)`;

    activeHost.replaceChildren();
    if (!activeTasks.length) {
      activeHost.append(el("p", { textContent: "No tasks queued or running in this session." }));
    } else {
      for (const task of activeTasks) {
        const card = el("div", { className: "study-inline-form" }, [
          el("strong", { textContent: `${task.id} · ${String(task.status).toUpperCase()} (${task.completedSteps}/${task.stepCount} steps)` })
        ]);
        if (task.pendingApproval) {
          card.append(el("p", { textContent: task.pendingApproval.message || "Approval required before continuing." }));
          card.append(
            button("APPROVE STEP", async () => {
              if (task.pendingApproval.id === "plan") await runtime.tasks.approve(task.id);
              else await runtime.tasks.approveStep(task.id, task.pendingApproval.id, true);
              render();
            }),
            button("DENY STEP", async () => {
              if (task.pendingApproval.id === "plan") await runtime.tasks.deny(task.id);
              else await runtime.tasks.approveStep(task.id, task.pendingApproval.id, false);
              render();
            })
          );
        }
        if (task.status === "running") {
          card.append(button("PAUSE", () => { runtime.tasks.pause(task.id); render(); }));
        }
        if (task.status === "paused") {
          card.append(button("RESUME", () => { runtime.tasks.resume(task.id); render(); }));
        }
        if (["queued", "waiting-approval", "running", "paused"].includes(task.status)) {
          card.append(button("CANCEL TASK", () => { runtime.tasks.cancel(task.id); render(); }));
        }
        activeHost.append(card);
      }
    }

    historyHost.replaceChildren();
    const report = typeof runtime.tasks.recoveryReport === "function"
      ? runtime.tasks.recoveryReport()
      : null;
    const interrupted = Array.isArray(report?.interruptedTasks)
      ? report.interruptedTasks
      : historyEntries.filter(item => item.status === "interrupted");
    if (interrupted.length > 0 && typeof runtime.tasks.acknowledgeInterrupted === "function") {
      const notice = el("div", { className: "study-inline-form" }, [
        el("strong", { textContent: `RESTART RECOVERY · ${interrupted.length} interrupted task(s) need review` }),
        button("ACKNOWLEDGE INTERRUPTED", () => {
          runtime.tasks.acknowledgeInterrupted();
          render();
        })
      ]);
      historyHost.append(notice);
    }
    if (!historyEntries.length) {
      historyHost.append(el("p", { textContent: "No persisted task journal records." }));
    } else {
      for (const item of historyEntries.slice(0, 10)) {
        historyHost.append(el("p", {
          textContent: `${item.id} · ${item.status} · step ${item.step}/${item.totalSteps}${item.requiresApproval ? " · approval pending" : ""}`
        }));
      }
    }
    return { activeCount: activeTasks.length, runningCount, journalCount: historyEntries.length };
  }

  const runDemoTaskBtn = button("RUN CAPABILITY CHECK TASK", async () => {
    if (!runtime.agents?.createPlan) return;
    try {
      const plan = runtime.agents.createPlan([{ tool: "runtime.capabilities", input: {}, summary: "Check device capabilities" }]);
      await runtime.tasks.start(plan, { requirePlanApproval: true });
      render();
    } catch (error) {
      summary.textContent = error?.message || "Could not start capability task.";
    }
  });
  const refreshBtn = button("REFRESH TASKS", () => render());
  const clearHistoryBtn = button("CLEAR TASK HISTORY", () => {
    if (!confirmAction("Clear local task history records from this browser?")) return;
    runtime.tasks.clearHistory?.();
    render();
  });

  const routinesHost = el("div", { className: "routine-builder-host" });

  mount.replaceChildren(
    kpiGrid,
    el("div", { className: "study-inline-form" }, [summary, runDemoTaskBtn, refreshBtn, clearHistoryBtn]),
    activeHost,
    el("h4", { textContent: "PERSISTED TASK JOURNAL (METADATA ONLY)" }),
    historyHost,
    routinesHost
  );

  render();
  mountRoutineBuilderPanel({ mount: routinesHost, runtime, documentRef });

  return Object.freeze({ render });
}
