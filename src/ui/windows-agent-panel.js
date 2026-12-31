export function mountWindowsAgentPanel(runtime, host) {
  if (!runtime?.windows || !host || host.querySelector("[data-windows-agent-panel]")) return null;

  const panel = document.createElement("section");
  panel.dataset.windowsAgentPanel = "true";
  panel.className = "telemetry-controls";
  panel.setAttribute("aria-label", "Windows operating assistant");

  const title = document.createElement("strong");
  title.textContent = "WINDOWS OPERATING LAYER";
  const status = document.createElement("p");
  status.setAttribute("aria-live", "polite");
  const token = document.createElement("input");
  token.type = "password";
  token.autocomplete = "off";
  token.spellcheck = false;
  token.className = "windows-token-input";
  token.placeholder = "Paste local pairing token";
  token.setAttribute("aria-label", "Windows helper pairing token");

  const pathInput = document.createElement("input");
  pathInput.type = "text";
  pathInput.className = "windows-path-input";
  pathInput.placeholder = "Approved folder or file path";
  pathInput.setAttribute("aria-label", "Approved Windows path");

  const destPathInput = document.createElement("input");
  destPathInput.type = "text";
  destPathInput.className = "windows-path-input";
  destPathInput.placeholder = "Destination file path or new name";
  destPathInput.setAttribute("aria-label", "Destination Windows path or new name");

  const fileSearchInput = document.createElement("input");
  fileSearchInput.type = "text";
  fileSearchInput.className = "windows-path-input";
  fileSearchInput.placeholder = "Find file across approved folders";
  fileSearchInput.setAttribute("aria-label", "Search approved Windows files");

  const photoOrientationSelect = document.createElement("select");
  photoOrientationSelect.className = "ui-field";
  photoOrientationSelect.setAttribute("aria-label", "Photo orientation filter");
  for (const [val, txt] of [["all", "All shapes"], ["landscape", "Landscape"], ["portrait", "Portrait"], ["square", "Square"]]) {
    const opt = document.createElement("option");
    opt.value = val;
    opt.textContent = txt;
    photoOrientationSelect.append(opt);
  }
  photoOrientationSelect.value = "all";

  const windowQueryInput = document.createElement("input");
  windowQueryInput.type = "text";
  windowQueryInput.className = "windows-path-input";
  windowQueryInput.placeholder = "Filter open windows (optional)";
  windowQueryInput.setAttribute("aria-label", "Filter open windows");

  const clipboardInput = document.createElement("input");
  clipboardInput.type = "text";
  clipboardInput.className = "windows-path-input";
  clipboardInput.placeholder = "Approved text to copy to clipboard";
  clipboardInput.setAttribute("aria-label", "Text for Windows clipboard");

  const uiaTargetProcessInput = document.createElement("input");
  uiaTargetProcessInput.type = "text";
  uiaTargetProcessInput.className = "windows-path-input";
  uiaTargetProcessInput.placeholder = "Target window process (e.g. notepad)";
  uiaTargetProcessInput.setAttribute("aria-label", "UI target process name");

  const uiaControlInput = document.createElement("input");
  uiaControlInput.type = "text";
  uiaControlInput.className = "windows-path-input";
  uiaControlInput.placeholder = "UI control name or automationId";
  uiaControlInput.setAttribute("aria-label", "UI control selector");

  const uiaKeysInput = document.createElement("input");
  uiaKeysInput.type = "text";
  uiaKeysInput.className = "windows-path-input";
  uiaKeysInput.placeholder = "Text or shortcut (e.g. Ctrl+F, Enter)";
  uiaKeysInput.setAttribute("aria-label", "UI keyboard input");

  const uiaCoordsInput = document.createElement("input");
  uiaCoordsInput.type = "text";
  uiaCoordsInput.className = "windows-path-input";
  uiaCoordsInput.placeholder = "Mouse x,y inside target window";
  uiaCoordsInput.setAttribute("aria-label", "UI mouse coordinates");

  const systemNoticeInput = document.createElement("input");
  systemNoticeInput.type = "text";
  systemNoticeInput.className = "windows-path-input";
  systemNoticeInput.placeholder = "Windows notification message";
  systemNoticeInput.setAttribute("aria-label", "Windows notification message");

  const volumeInput = document.createElement("input");
  volumeInput.type = "text";
  volumeInput.className = "windows-path-input";
  volumeInput.placeholder = "Volume % (0-100)";
  volumeInput.setAttribute("aria-label", "Windows audio volume percent");

  const browserSelect = document.createElement("select");
  browserSelect.className = "ui-field";
  browserSelect.setAttribute("aria-label", "Target browser profile");
  for (const [val, txt] of [["edge", "Edge (existing profile)"], ["chrome", "Chrome (existing profile)"], ["brave", "Brave (existing profile)"], ["firefox", "Firefox (existing profile)"]]) {
    const opt = document.createElement("option");
    opt.value = val;
    opt.textContent = txt;
    browserSelect.append(opt);
  }
  browserSelect.value = "edge";

  const browserUrlInput = document.createElement("input");
  browserUrlInput.type = "text";
  browserUrlInput.className = "windows-path-input";
  browserUrlInput.placeholder = "https://... (uses existing browser profile)";
  browserUrlInput.setAttribute("aria-label", "Browser URL to open");

  const localVoiceInput = document.createElement("input");
  localVoiceInput.type = "text";
  localVoiceInput.className = "windows-path-input";
  localVoiceInput.placeholder = "Wake phrase transcript or text for local TTS";
  localVoiceInput.setAttribute("aria-label", "Local voice transcript or text");

  const fileMatchesHost = document.createElement("div");
  fileMatchesHost.className = "study-list";
  fileMatchesHost.setAttribute("aria-label", "Matching approved Windows files");

  const windowsHost = document.createElement("div");
  windowsHost.className = "study-list";
  windowsHost.setAttribute("aria-label", "Open Windows applications");

  const uiElementsHost = document.createElement("div");
  uiElementsHost.className = "study-list";
  uiElementsHost.setAttribute("aria-label", "Inspected UI controls");

  const capabilitiesHost = document.createElement("div");
  capabilitiesHost.className = "study-list";
  capabilitiesHost.setAttribute("aria-label", "Windows capability scopes");

  const approvals = document.createElement("div");
  approvals.setAttribute("aria-label", "Pending Windows approvals");

  function button(label, action) {
    const control = document.createElement("button");
    control.type = "button";
    control.className = "telemetry-action";
    control.textContent = label;
    control.addEventListener("click", action);
    return control;
  }

  function renderWindowList(windowsList) {
    windowsHost.replaceChildren();
    if (!Array.isArray(windowsList) || !windowsList.length) {
      const empty = document.createElement("p");
      empty.textContent = "No matching non-blocked windows found.";
      windowsHost.append(empty);
      return;
    }
    for (const win of windowsList) {
      const row = document.createElement("div");
      row.className = "study-row";
      const label = document.createElement("span");
      label.className = "study-row-text";
      label.textContent = `${win.processName || "app"} · ${win.title || "Window"} (PID ${win.pid})`;
      const focusBtn = button("FOCUS", () => submit("focusWindow", { pid: win.pid, processName: win.processName }));
      const inspectBtn = button("INSPECT UI", () => {
        uiaTargetProcessInput.value = win.processName || "";
        submit("inspectUi", { pid: win.pid, processName: win.processName });
      });
      const closeBtn = button("CLOSE GENTLY", () => submit("closeWindow", { pid: win.pid, processName: win.processName }));
      row.append(label, focusBtn, inspectBtn, closeBtn);
      windowsHost.append(row);
    }
  }

  function renderUiElements(payload) {
    uiElementsHost.replaceChildren();
    const elements = Array.isArray(payload?.elements) ? payload.elements : null;
    if (!elements || !elements.length) {
      const empty = document.createElement("p");
      empty.textContent = "No interactive UI controls found.";
      uiElementsHost.append(empty);
      return;
    }
    if (payload.window?.processName) uiaTargetProcessInput.value = payload.window.processName;
    for (const el of elements) {
      const row = document.createElement("div");
      row.className = "study-row";
      const label = document.createElement("span");
      label.className = "study-row-text";
      label.textContent = `${el.controlType || "Control"} · ${el.name || el.automationId || "Unnamed"}`;
      const useBtn = button("USE CONTROL", () => {
        uiaControlInput.value = el.automationId || el.name || "";
        if (el.bounds && Number.isFinite(el.bounds.x) && Number.isFinite(el.bounds.y)) {
          const cx = Math.round(el.bounds.x + Math.max(0, el.bounds.width || 0) / 2);
          const cy = Math.round(el.bounds.y + Math.max(0, el.bounds.height || 0) / 2);
          uiaCoordsInput.value = `${cx},${cy}`;
        }
        status.textContent = `Selected ${el.name || el.automationId || "control"}`;
      });
      row.append(label, useBtn);
      uiElementsHost.append(row);
    }
  }

  function renderFileMatches(matches) {
    fileMatchesHost.replaceChildren();
    if (!Array.isArray(matches) || !matches.length) {
      const empty = document.createElement("p");
      empty.textContent = "No matching files found in approved folders.";
      fileMatchesHost.append(empty);
      return;
    }
    for (const item of matches) {
      const row = document.createElement("div");
      row.className = "study-row";
      const label = document.createElement("span");
      label.className = "study-row-text";
      const dims = item.width && item.height ? ` · ${item.width}x${item.height}` : "";
      const dateStr = item.modifiedAt ? ` · ${String(item.modifiedAt).slice(0, 10)}` : "";
      label.textContent = `${item.name || "file"} · ${item.relativePath || item.path}${dims}${dateStr}`;
      const selectBtn = button("USE PATH", () => {
        pathInput.value = item.path || "";
        status.textContent = `Selected ${item.name || "file"}`;
      });
      row.append(label, selectBtn);
      fileMatchesHost.append(row);
    }
  }

  async function refreshCapabilities() {
    capabilitiesHost.replaceChildren();
    if (!runtime.windows.status().connected || typeof runtime.windows.listCapabilities !== "function") return;
    const response = await runtime.windows.listCapabilities();
    const scopes = response?.data?.scopes;
    const revoked = new Set(response?.data?.revokedScopes || []);
    if (!response?.ok || !Array.isArray(scopes)) return;
    for (const scope of scopes) {
      const isRevoked = revoked.has(scope);
      const row = document.createElement("div");
      row.className = "study-row";
      const label = document.createElement("span");
      label.className = "study-row-text";
      label.textContent = `Scope: ${scope} · ${isRevoked ? "REVOKED" : "ENABLED"}`;
      const toggle = button(isRevoked ? "RESTORE SCOPE" : "REVOKE SCOPE", async () => {
        const res = isRevoked
          ? await runtime.windows.restoreScope(scope)
          : await runtime.windows.revokeScope(scope);
        status.textContent = res.message || `Updated ${scope}.`;
        await refreshCapabilities();
      });
      row.append(label, toggle);
      capabilitiesHost.append(row);
    }
  }

  let lastConnected = Boolean(runtime.windows.status().connected);

  async function refreshApprovals() {
    approvals.replaceChildren();
    const nowConnected = Boolean(runtime.windows.status().connected);
    if (!nowConnected) {
      if (lastConnected || runtime.isEmergencyLocked?.()) {
        status.textContent = runtime.isEmergencyLocked?.()
          ? "DISCONNECTED · EMERGENCY LOCK ACTIVE"
          : "DISCONNECTED · LOCAL HELPER";
      }
      lastConnected = false;
      return;
    }
    lastConnected = true;
    const result = await runtime.windows.listApprovals();
    const items = Array.isArray(result?.data)
      ? result.data
      : Array.isArray(result?.data?.approvals)
        ? result.data.approvals
        : null;
    if (!result?.ok || !items) {
      status.textContent = result?.message || "Could not load approvals.";
      return;
    }
    if (!items.length) {
      const empty = document.createElement("p");
      empty.textContent = "No pending approvals.";
      approvals.appendChild(empty);
      return;
    }
    for (const item of items) {
      const row = document.createElement("div");
      row.className = "telemetry-controls";
      const readBack = document.createElement("p");
      readBack.textContent = item.readBack || item.action || "Windows action";
      const approve = button("APPROVE", async () => {
        const response = await runtime.windows.approve(item.id);
        status.textContent = response.message;
        if (response.ok && response.data?.result !== undefined) {
          if (Array.isArray(response.data.result?.windows)) {
            renderWindowList(response.data.result.windows);
          }
          if (Array.isArray(response.data.result?.elements)) {
            renderUiElements(response.data.result);
          }
          if (Array.isArray(response.data.result?.matches)) {
            renderFileMatches(response.data.result.matches);
          }
          status.textContent += " · " + JSON.stringify(response.data.result).slice(0, 1200);
        }
        await refreshApprovals();
      });
      const deny = button("DENY", async () => {
        const response = await runtime.windows.deny(item.id);
        status.textContent = response.message;
        await refreshApprovals();
      });
      row.append(readBack, approve, deny);
      approvals.appendChild(row);
    }
  }

  const connect = button("CONNECT WINDOWS HELPER", async () => {
    const value = token.value;
    token.value = "";
    status.textContent = "CONNECTING...";
    const result = await runtime.windows.connect(value);
    status.textContent = result.ok ? "CONNECTED · TOKEN HELD IN MEMORY ONLY" : result.message;
    await refreshApprovals();
    await refreshCapabilities();
  });
  const disconnect = button("DISCONNECT", () => {
    runtime.windows.disconnect();
    approvals.replaceChildren();
    fileMatchesHost.replaceChildren();
    windowsHost.replaceChildren();
    uiElementsHost.replaceChildren();
    capabilitiesHost.replaceChildren();
    status.textContent = "DISCONNECTED · TOKEN CLEARED";
  });

  async function submit(action, args) {
    if (!args) return;
    const result = await runtime.windows.submit(action, args);
    status.textContent = result.ok
      ? (result.code === "APPROVAL_REQUIRED" ? result.data?.readBack || "Approval required." : result.message)
      : result.message;
    if (result.ok && result.code !== "APPROVAL_REQUIRED" && result.data?.result !== undefined) {
      if (Array.isArray(result.data.result?.windows)) {
        renderWindowList(result.data.result.windows);
      }
      if (Array.isArray(result.data.result?.elements)) {
        renderUiElements(result.data.result);
      }
      if (Array.isArray(result.data.result?.matches)) {
        renderFileMatches(result.data.result.matches);
      }
      status.textContent += " · " + JSON.stringify(result.data.result).slice(0, 1200);
    }
    await refreshApprovals();
  }

  function submitPathAction(action) {
    const value = pathInput.value.trim();
    if (!value) {
      status.textContent = "Enter an approved folder or file path above first.";
      pathInput.focus();
      return;
    }
    submit(action, { path: value });
  }

  function submitTransferAction(action, { dryRun = false } = {}) {
    const sourcePath = pathInput.value.trim();
    const target = destPathInput.value.trim();
    if (!sourcePath || !target) {
      status.textContent = "Enter both source path and destination path or new name above first.";
      (sourcePath ? destPathInput : pathInput).focus();
      return;
    }
    if (action === "renameFile") {
      submit(action, { sourcePath, newName: target, dryRun });
    } else {
      submit(action, { sourcePath, destinationPath: target, dryRun });
    }
  }

  const actions = document.createElement("div");
  actions.className = "telemetry-controls";
  actions.append(
    button("OPEN NOTEPAD", () => submit("openApp", { id: "notepad" })),
    button("OPEN CALCULATOR", () => submit("openApp", { id: "calculator" })),
    pathInput,
    destPathInput,
    button("LIST APPROVED FOLDER", () => submitPathAction("listFolder")),
    button("OPEN APPROVED FILE", () => submitPathAction("openFile")),
    button("OPEN APPROVED FOLDER", () => submitPathAction("openFolder")),
    button("PREVIEW COPY", () => submitTransferAction("copyFile", { dryRun: true })),
    button("COPY FILE", () => submitTransferAction("copyFile")),
    button("MOVE FILE", () => submitTransferAction("moveFile")),
    button("RENAME FILE", () => submitTransferAction("renameFile")),
    button("UNDO LAST FILE OP", () => submit("undoLastFileOp", {})),
    fileSearchInput,
    button("SEARCH APPROVED FILES", () => {
      const q = fileSearchInput.value.trim();
      if (!q) {
        status.textContent = "Enter a file query above first.";
        fileSearchInput.focus();
        return;
      }
      submit("searchFiles", { query: q });
    }),
    photoOrientationSelect,
    button("SEARCH PHOTOS", () => {
      submit("searchPhotos", {
        query: fileSearchInput.value.trim(),
        orientation: photoOrientationSelect.value || "all"
      });
    }),
    fileMatchesHost,
    button("CAPTURE SCREENSHOT", () => submit("takeScreenshot", {})),
    button("CAPTURE SCREEN CONTEXT", () => {
      const proc = uiaTargetProcessInput.value.trim();
      submit("screenContext", proc ? { processName: proc } : {});
    }),
    button("READ CLIPBOARD", () => submit("clipboardRead", {})),
    clipboardInput,
    button("COPY TO CLIPBOARD", () => {
      const text = clipboardInput.value;
      if (!text) {
        status.textContent = "Enter non-sensitive text to copy above first.";
        clipboardInput.focus();
        return;
      }
      clipboardInput.value = "";
      submit("clipboardWrite", { text });
    }),
    button("CLEAR CLIPBOARD", () => submit("clipboardClear", {})),
    windowQueryInput,
    button("LIST OPEN WINDOWS", () => submit("listWindows", { query: windowQueryInput.value.trim() })),
    windowsHost,
    uiaTargetProcessInput,
    button("INSPECT WINDOW UI", () => {
      const target = uiaTargetProcessInput.value.trim();
      if (!target) {
        status.textContent = "Enter a target window process name above first.";
        uiaTargetProcessInput.focus();
        return;
      }
      submit("inspectUi", { processName: target });
    }),
    uiaControlInput,
    button("CLICK UI CONTROL", () => {
      const target = uiaTargetProcessInput.value.trim();
      const ctrl = uiaControlInput.value.trim();
      if (!target || !ctrl) {
        status.textContent = "Enter both target window process and UI control above first.";
        (!target ? uiaTargetProcessInput : uiaControlInput).focus();
        return;
      }
      submit("uiClickControl", { processName: target, name: ctrl });
    }),
    uiaKeysInput,
    button("SEND KEYS", () => {
      const target = uiaTargetProcessInput.value.trim();
      const value = uiaKeysInput.value;
      if (!target || !value.trim()) {
        status.textContent = "Enter target window process and text or shortcut above first.";
        (!target ? uiaTargetProcessInput : uiaKeysInput).focus();
        return;
      }
      const isShortcut = /^(?:enter|tab|shift\+tab|esc|escape|f5|(?:ctrl|alt)\+[a-z0-9]+)$/i.test(value.trim());
      submit("sendKeys", isShortcut ? { processName: target, shortcut: value.trim() } : { processName: target, text: value });
    }),
    uiaCoordsInput,
    button("MOUSE CLICK", () => {
      const target = uiaTargetProcessInput.value.trim();
      const match = /^\s*(\d{1,5})\s*,\s*(\d{1,5})\s*$/.exec(uiaCoordsInput.value);
      if (!target || !match) {
        status.textContent = "Enter target window process and x,y coordinates above first.";
        (!target ? uiaTargetProcessInput : uiaCoordsInput).focus();
        return;
      }
      submit("mouseAction", { processName: target, action: "click", x: Number(match[1]), y: Number(match[2]), button: "left" });
    }),
    uiElementsHost,
    systemNoticeInput,
    button("SEND NOTIFICATION", () => {
      const body = systemNoticeInput.value.trim();
      if (!body) {
        status.textContent = "Enter a Windows notification message above first.";
        systemNoticeInput.focus();
        return;
      }
      systemNoticeInput.value = "";
      submit("sendNotification", { title: "ORACLE", body, level: "info" });
    }),
    volumeInput,
    button("GET AUDIO & SETTINGS", () => {
      submit("getUserSettings", { setting: "all" });
    }),
    button("SET VOLUME", () => {
      const level = Number(volumeInput.value.trim());
      if (!Number.isInteger(level) || level < 0 || level > 100) {
        status.textContent = "Enter a whole number volume between 0 and 100 above first.";
        volumeInput.focus();
        return;
      }
      submit("audioControl", { action: "set", level });
    }),
    button("MUTE AUDIO", () => submit("audioControl", { action: "mute" })),
    button("UNMUTE AUDIO", () => submit("audioControl", { action: "unmute" })),
    browserSelect,
    browserUrlInput,
    button("PREVIEW BROWSER URL", () => {
      const url = browserUrlInput.value.trim();
      if (!url) {
        status.textContent = "Enter a valid http/https URL above first.";
        browserUrlInput.focus();
        return;
      }
      submit("openBrowserUrl", { browser: browserSelect.value || "edge", url, dryRun: true });
    }),
    button("OPEN IN BROWSER", () => {
      const url = browserUrlInput.value.trim();
      if (!url) {
        status.textContent = "Enter a valid http/https URL above first.";
        browserUrlInput.focus();
        return;
      }
      submit("openBrowserUrl", { browser: browserSelect.value || "edge", url });
    }),
    button("PLAN WORKFLOW", () => {
      const url = browserUrlInput.value.trim();
      if (!url) {
        status.textContent = "Enter a valid http/https URL above first.";
        browserUrlInput.focus();
        return;
      }
      submit("planBrowserWorkflow", { browser: browserSelect.value || "edge", steps: [{ action: "openUrl", url }] });
    }),
    localVoiceInput,
    button("VOICE STATUS", () => submit("localVoiceStatus", {})),
    button("MUTE LOCAL MIC", () => submit("localVoiceControl", { command: "muteMic" })),
    button("UNMUTE LOCAL MIC", () => submit("localVoiceControl", { command: "unmuteMic" })),
    button("BARGE-IN STOP", () => submit("localVoiceControl", { command: "bargeIn" })),
    button("TEST WAKE WORD", () => {
      const transcript = localVoiceInput.value.trim();
      if (!transcript) {
        status.textContent = "Enter a wake phrase transcript above first.";
        localVoiceInput.focus();
        return;
      }
      submit("localVoiceControl", { command: "evaluateWake", transcript });
    }),
    capabilitiesHost
  );

  const refresh = button("REFRESH APPROVALS", refreshApprovals);
  panel.append(title, status, token, connect, disconnect, actions, refresh, approvals);
  host.appendChild(panel);
  status.textContent = runtime.windows.status().connected
    ? "CONNECTED · TOKEN HELD IN MEMORY ONLY"
    : "DISCONNECTED · LOCAL HELPER";
  window.addEventListener("oracle:windows-agent-update", refreshApprovals);
  return panel;
}
