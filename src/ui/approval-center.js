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
  const permissionHeading = document.createElement("h4");
  permissionHeading.textContent = "COMMAND PERMISSIONS";
  const permissionList = document.createElement("div");
  permissionList.dataset.permissionList = "true";
  const list = document.createElement("div");
  list.dataset.approvalList = "true";
  const decisionControls = document.createElement("div");
  decisionControls.className = "telemetry-note";
  const autonomySection = document.createElement("div");
  autonomySection.className = "telemetry-note";
  const sensorSelects = [];
  if (runtime.security?.autonomy && typeof runtime.security.autonomy.getProfile === "function") {
    const autonomyHeading = document.createElement("h4");
    autonomyHeading.textContent = "AUTONOMY PROFILE & SENSORS";
    const profileSelect = document.createElement("select");
    profileSelect.className = "telemetry-action";
    profileSelect.setAttribute("aria-label", "Autonomy profile");
    for (const [val, label] of [
      ["assist", "Assist (always ask)"],
      ["prepare", "Prepare (preview only)"],
      ["supervised", "Supervised (reversible local standing rules)"],
      ["scoped-autonomous", "Scoped Autonomous (low-risk local)"]
    ]) {
      profileSelect.add(new Option(label, val));
    }
    profileSelect.value = runtime.security.autonomy.getProfile();
    profileSelect.addEventListener("change", () => {
      try { runtime.security.autonomy.setProfile(profileSelect.value); } catch {}
    });
    autonomySection.append(autonomyHeading, profileSelect);

    if (runtime.security?.sensors && typeof runtime.security.sensors.permissions === "function") {
      const perms = runtime.security.sensors.permissions();
      for (const sensor of Object.keys(perms)) {
        const row = document.createElement("label");
        row.className = "telemetry-note";
        const name = document.createElement("span");
        name.textContent = `Sensor: ${sensor}`;
        const sel = document.createElement("select");
        sel.className = "telemetry-action";
        sel.setAttribute("aria-label", `Sensor permission for ${sensor}`);
        for (const [val, label] of [["allow", "Allow"], ["ask", "Ask"], ["block", "Block"]]) {
          sel.add(new Option(label, val));
        }
        sel.value = perms[sensor];
        sel.addEventListener("change", () => {
          runtime.security.sensors.setPermission(sensor, sel.value);
        });
        sensorSelects.push({ sensor, sel });
        row.append(name, sel);
        autonomySection.append(row);
      }
    }
  }
  const decisionSummary = document.createElement("p");
  decisionSummary.className = "telemetry-note";
  decisionSummary.setAttribute("aria-live", "polite");
  const clearPermissionsBtn = document.createElement("button");
  clearPermissionsBtn.type = "button";
  clearPermissionsBtn.className = "telemetry-action";
  clearPermissionsBtn.textContent = "CLEAR SAVED PERMISSIONS";
  const confirmClearBtn = document.createElement("button");
  confirmClearBtn.type = "button";
  confirmClearBtn.className = "telemetry-action";
  confirmClearBtn.textContent = "CONFIRM CLEAR ALL";
  confirmClearBtn.hidden = true;
  const cancelClearBtn = document.createElement("button");
  cancelClearBtn.type = "button";
  cancelClearBtn.className = "telemetry-action";
  cancelClearBtn.textContent = "CANCEL";
  cancelClearBtn.hidden = true;
  decisionControls.append(decisionSummary, clearPermissionsBtn, confirmClearBtn, cancelClearBtn);
  panel.append(heading, summary, autonomySection, permissionHeading, permissionList, decisionControls, list);

  const toolSelects = [];
  for (const tool of runtime.listTools()) {
    const row = document.createElement("label");
    row.className = "telemetry-note";
    const name = document.createElement("span");
    name.textContent = tool.name;
    const select = document.createElement("select");
    select.className = "telemetry-action";
    select.setAttribute("aria-label", "Permission for " + tool.name);
    for (const [value, label] of [["allowed", "Allow"], ["ask-first", "Ask first"], ["blocked", "Block"]]) {
      select.add(new Option(label, value));
    }
    select.value = runtime.security.permissions.get(tool.name);
    select.addEventListener("change", () => {
      try {
        runtime.security.permissions.set(tool.name, select.value, { scope: "command-policy" });
        renderDecisions();
      } catch {
        select.value = runtime.security.permissions.get(tool.name);
      }
    });
    toolSelects.push({ tool, select });
    row.append(name, select);
    permissionList.appendChild(row);
  }
  parent.appendChild(panel);

  function renderDecisions() {
    for (const { tool, select } of toolSelects) {
      select.value = runtime.security.permissions.get(tool.name);
    }
    for (const { sensor, sel } of sensorSelects) {
      const currentPerms = runtime.security?.sensors?.permissions?.();
      if (currentPerms && sensor in currentPerms) sel.value = currentPerms[sensor];
    }
    const entries = typeof runtime.security.permissions.decisions === "function"
      ? runtime.security.permissions.decisions()
      : [];
    if (!entries.length) {
      decisionSummary.textContent = "No saved permission decisions yet. Unknown commands always ask first.";
      return;
    }
    const latest = entries[entries.length - 1];
    const when = latest.timestamp ? new Date(latest.timestamp).toLocaleTimeString() : "recently";
    decisionSummary.textContent = `${entries.length} recorded decision(s) · latest: ${latest.action} (${latest.scope}) → ${latest.decision} at ${when}.`;
  }

  clearPermissionsBtn.addEventListener("click", () => {
    clearPermissionsBtn.hidden = true;
    confirmClearBtn.hidden = false;
    cancelClearBtn.hidden = false;
    decisionSummary.textContent = "Confirm resetting all saved command permissions to Ask first.";
  });
  cancelClearBtn.addEventListener("click", () => {
    clearPermissionsBtn.hidden = false;
    confirmClearBtn.hidden = true;
    cancelClearBtn.hidden = true;
    renderDecisions();
  });
  confirmClearBtn.addEventListener("click", () => {
    if (typeof runtime.security.permissions.clearAll === "function") {
      runtime.security.permissions.clearAll({ confirmed: true });
    }
    clearPermissionsBtn.hidden = false;
    confirmClearBtn.hidden = true;
    cancelClearBtn.hidden = true;
    renderDecisions();
  });
  renderDecisions();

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
    renderDecisions();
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
