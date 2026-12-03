const STORAGE_KEY = "oracle:permission-decisions:v1";

function safeRead(storage) {
  try {
    const value = JSON.parse(storage?.getItem(STORAGE_KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}

function safeWrite(storage, value) {
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(value)); return true; }
  catch { return false; }
}

function validRequest(input) {
  const tool = String(input?.tool || "").trim();
  if (!tool || tool.length > 100) throw new TypeError("A valid tool name is required.");
  return {
    tool,
    description: String(input?.description || "").slice(0, 500),
    scope: String(input?.scope || "single-action").slice(0, 100)
  };
}

/**
 * UI-only permission prompt. The calling runtime must enforce the returned decision.
 * Remembered choices are scoped to one tool and either this tab session or future visits.
 */
export function createPermissionPrompt({
  documentRef = globalThis.document,
  storage = (() => { try { return globalThis.localStorage; } catch { return null; } })()
} = {}) {
  const sessionDecisions = new Map();
  const pending = new Set();
  let destroyed = false;
  let nextDialogId = 0;

  function request(input) {
    if (destroyed) return Promise.resolve({ approved: false, remembered: false, scope: "single-action", reason: "unavailable" });
    const requestInfo = validRequest(input);
    const key = requestInfo.tool + "::" + requestInfo.scope;
    const saved = safeRead(storage)[key];
    if (saved && (saved.decision === "approve" || saved.decision === "deny")) {
      return Promise.resolve({ approved: saved.decision === "approve", remembered: true, scope: saved.rememberScope || "always" });
    }
    const session = sessionDecisions.get(key);
    if (session) return Promise.resolve({ approved: session === "approve", remembered: true, scope: "session" });
    if (!documentRef?.body || typeof documentRef.createElement !== "function") {
      return Promise.resolve({ approved: false, remembered: false, scope: "single-action", reason: "ui-unavailable" });
    }

    return new Promise(resolve => {
      let result = null;
      const dialogId = ++nextDialogId;
      const previousFocus = documentRef.activeElement;
      const dialog = documentRef.createElement("dialog");
      dialog.className = "oracle-permission-dialog";
      dialog.setAttribute("aria-labelledby", "oracle-permission-title-" + dialogId);
      dialog.setAttribute("aria-describedby", "oracle-permission-description-" + dialogId);
      const panel = documentRef.createElement("section");
      panel.className = "oracle-permission-panel";
      const eyebrow = documentRef.createElement("p");
      eyebrow.className = "oracle-permission-eyebrow";
      eyebrow.textContent = "PERMISSION REQUEST";
      const heading = documentRef.createElement("h2");
      heading.id = "oracle-permission-title-" + dialogId;
      heading.textContent = "Allow this action?";
      const description = documentRef.createElement("p");
      description.id = "oracle-permission-description-" + dialogId;
      description.textContent = requestInfo.description || ("ORACLE wants to use " + requestInfo.tool + ".");
      const detail = documentRef.createElement("p");
      detail.className = "oracle-permission-detail";
      detail.textContent = "Tool: " + requestInfo.tool + " · Scope: " + requestInfo.scope;

      const rememberLabel = documentRef.createElement("label");
      rememberLabel.className = "oracle-permission-remember";
      const remember = documentRef.createElement("input");
      remember.type = "checkbox";
      remember.checked = false;
      const rememberText = documentRef.createElement("span");
      rememberText.textContent = "Remember my decision";
      rememberLabel.append(remember, rememberText);

      const scopeLabel = documentRef.createElement("label");
      scopeLabel.className = "oracle-permission-scope-label";
      scopeLabel.textContent = "Remember for";
      const scope = documentRef.createElement("select");
      scope.className = "oracle-permission-scope";
      scope.disabled = true;
      const sessionOption = documentRef.createElement("option");
      sessionOption.value = "session";
      sessionOption.textContent = "This session";
      const alwaysOption = documentRef.createElement("option");
      alwaysOption.value = "always";
      alwaysOption.textContent = "Future visits (this tool only)";
      scope.append(sessionOption, alwaysOption);
      scopeLabel.appendChild(scope);

      const actions = documentRef.createElement("div");
      actions.className = "oracle-permission-actions";
      const deny = documentRef.createElement("button");
      deny.type = "button";
      deny.className = "oracle-permission-deny";
      deny.textContent = "Deny";
      const approve = documentRef.createElement("button");
      approve.type = "button";
      approve.className = "oracle-permission-approve";
      approve.textContent = "Approve";
      actions.append(deny, approve);
      panel.append(eyebrow, heading, description, detail, rememberLabel, scopeLabel, actions);
      dialog.appendChild(panel);

      const finish = decision => {
        if (result) return;
        const rememberChoice = remember.checked;
        const rememberScope = scope.value === "session" ? "session" : "always";
        result = {
          approved: decision === "approve",
          remembered: rememberChoice,
          scope: rememberChoice ? rememberScope : "single-action"
        };
        if (rememberChoice) {
          if (rememberScope === "session") sessionDecisions.set(key, decision);
          else {
            const all = safeRead(storage);
            all[key] = { decision, rememberScope: "always", updatedAt: Date.now() };
            safeWrite(storage, all);
          }
        }
        dialog.close();
      };
      remember.addEventListener("change", () => { scope.disabled = !remember.checked; });
      deny.addEventListener("click", () => finish("deny"));
      approve.addEventListener("click", () => finish("approve"));
      dialog.addEventListener("cancel", event => { event.preventDefault(); finish("deny"); });
      dialog.addEventListener("close", () => {
        pending.delete(dialog);
        dialog.remove();
        previousFocus?.focus?.();
        resolve(result || { approved: false, remembered: false, scope: "single-action", reason: "dismissed" });
      }, { once: true });

      pending.add(dialog);
      documentRef.body.appendChild(dialog);
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      approve.focus?.();
    });
  }

  function clear(tool) {
    if (tool) {
      const prefix = String(tool).trim() + "::";
      for (const key of sessionDecisions.keys()) if (key.startsWith(prefix)) sessionDecisions.delete(key);
      const all = safeRead(storage);
      for (const key of Object.keys(all)) if (key.startsWith(prefix)) delete all[key];
      safeWrite(storage, all);
      return;
    }
    sessionDecisions.clear();
    safeWrite(storage, {});
  }

  function list() {
    const entries = [];
    const saved = safeRead(storage);
    for (const [key, value] of Object.entries(saved)) {
      if (!value || !["approve", "deny"].includes(value.decision)) continue;
      const split = key.indexOf("::");
      if (split <= 0) continue;
      entries.push({
        tool: key.slice(0, split),
        scope: key.slice(split + 2),
        rememberScope: "always",
        decision: value.decision,
        updatedAt: Number.isFinite(value.updatedAt) ? value.updatedAt : null
      });
    }
    for (const [key, decision] of sessionDecisions.entries()) {
      const split = key.indexOf("::");
      if (split <= 0) continue;
      entries.push({ tool: key.slice(0, split), scope: key.slice(split + 2), rememberScope: "session", decision, updatedAt: null });
    }
    return entries.sort((a, b) => a.tool.localeCompare(b.tool) || a.scope.localeCompare(b.scope));
  }

  function revoke(tool, scope) {
    const key = String(tool || "").trim() + "::" + String(scope || "");
    if (!tool || !scope) return false;
    const sessionRemoved = sessionDecisions.delete(key);
    const all = safeRead(storage);
    const hadPersistent = Object.prototype.hasOwnProperty.call(all, key);
    if (hadPersistent) {
      delete all[key];
      if (!safeWrite(storage, all)) return false;
    }
    return sessionRemoved || hadPersistent;
  }

  function destroy() {
    destroyed = true;
    for (const dialog of [...pending]) {
      dialog.close();
    }
    pending.clear();
  }

  return Object.freeze({ request, clear, list, revoke, destroy });
}
