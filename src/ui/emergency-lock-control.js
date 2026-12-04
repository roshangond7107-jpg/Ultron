export function mountEmergencyLockControl({ mount, runtime, confirmAction, documentRef = globalThis.document } = {}) {
  if (!mount || !runtime || typeof runtime.emergencyLock !== "function" || !documentRef) return null;
  if (mount.querySelector("[data-emergency-lock]")) return null;

  const button = documentRef.createElement("button");
  button.type = "button";
  button.className = "drawer-action drawer-action-danger";
  button.dataset.emergencyLock = "true";
  button.textContent = "EMERGENCY LOCK";
  const status = documentRef.createElement("p");
  status.setAttribute("role", "status");
  status.dataset.emergencyLockStatus = "true";
  mount.append(button, status);

  button.addEventListener("click", () => {
    const confirm = confirmAction || (message => globalThis.confirm(message));
    if (!confirm("Emergency Lock disables tools and revokes active sessions until this page is reloaded. Continue?")) return;
    const result = runtime.emergencyLock();
    button.disabled = true;
    button.textContent = "EMERGENCY LOCK ACTIVE";
    status.textContent = "Emergency Lock active. " + Number(result?.revokedSessions || 0) + " active session(s) revoked. Reload to start a new runtime session.";
    if (typeof globalThis.window?.dispatchEvent === "function" && typeof globalThis.CustomEvent === "function") {
      globalThis.window.dispatchEvent(new globalThis.CustomEvent("oracle:emergency-lock", { detail: result }));
    }
  });
  return button;
}
