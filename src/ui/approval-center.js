/** Mounts a local approval inbox for ORACLE background tasks and paired Windows actions. */
export function mountApprovalCenter(runtime, parent) {
  if (!runtime || !parent || parent.querySelector("[data-approval-center]")) return null;
  const panel = document.createElement("section");
  panel.dataset.approvalCenter = "true";
  panel.className = "telemetry-controls";
  panel.setAttribute("aria-label", "Approval centre");
  const heading = document.createElement("h3");
  heading.textContent = "APPROVAL CENTRE";
  const summary = document.createElement("p");
  summary.className = "telemetry-note";
  summary.setAttribute("aria-live", "polite");
  summary.textContent = "Checking pending approvals…";
  const list = document.createElement("div");
  list.dataset.approvalList = "true";
  panel.append(heading, summary, list);
  parent.appendChild(panel);

  const actionButton = (label, handler) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "telemetry-action";
    button.textContent = label;
    button.addEventListener("click", async () => {
      button.disabled = true;
      try { const result = await handler(); if (result?.ok === false) throw new Error(result.code || "Approval failed"); await refresh(); }
      catch { summary.textContent = "The decision could not be completed. Refresh and try again."; }
      finally { button.disabled = false; }
    });
    return button;
  };

  async function refresh() {
    list.replaceChildren();
    const tasks = runtime.tasks.list().filter(task => task.status === "waiting-approval" && task.pendingApproval);
    let windows = [];
    try { windows = await runtime.windows.listApprovals(); } catch {}
    const pendingWindows = Array.isArray(windows) ? windows : Array.isArray(windows?.data) ? windows.data : Array.isArray(windows?.data?.approvals) ? windows.data.approvals : [];
    summary.textContent = tasks.length + " task approval(s) · " + pendingWindows.length + " device approval(s)";
    for (const task of tasks) {
      const item = document.createElement("div");
      item.className = "telemetry-note";
      const description = document.createElement("p");
      description.textContent = "Task " + task.id + ": " + String(task.pendingApproval.message || "Approval required").slice(0, 160);
      item.append(description,
        actionButton("APPROVE TASK", async () => { if (task.pendingApproval.id === "plan") runtime.tasks.approve(task.id); else runtime.tasks.approveStep(task.id, task.pendingApproval.id, true); }),
        actionButton("DENY TASK", async () => { if (task.pendingApproval.id === "plan") runtime.tasks.deny(task.id); else runtime.tasks.approveStep(task.id, task.pendingApproval.id, false); }));
      list.appendChild(item);
    }
    for (const approval of pendingWindows) {
      const item = document.createElement("div");
      item.className = "telemetry-note";
      const description = document.createElement("p");
      description.textContent = String(approval.readBack || approval.action || "Device action") + " · " + String(approval.status || "pending");
      item.append(description,
        actionButton("APPROVE DEVICE ACTION", async () => runtime.windows.approve(approval.id)),
        actionButton("DENY DEVICE ACTION", async () => runtime.windows.deny(approval.id)));
      list.appendChild(item);
    }
    if (!tasks.length && !pendingWindows.length) {
      const empty = document.createElement("p");
      empty.className = "telemetry-note";
      empty.textContent = "No pending approvals. Sensitive actions remain approval-gated.";
      list.appendChild(empty);
    }
  }

  refresh();
  const onUpdate = () => refresh();
  window.addEventListener("oracle:windows-agent-update", onUpdate);
  window.addEventListener("oracle:task-update", onUpdate);
  return Object.freeze({ refresh, destroy() {
    window.removeEventListener("oracle:windows-agent-update", onUpdate);
    window.removeEventListener("oracle:task-update", onUpdate);
    panel.remove();
  } });
}
