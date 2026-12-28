import { watchServiceWorkerUpdates } from "../runtime/pwa-update.js";

/**
 * Mounts a non-blocking banner that alerts the user when a newer service worker
 * is waiting and reloads only after explicit confirmation.
 */
export function mountPwaUpdateBanner(parent, {
  serviceWorker = globalThis.navigator?.serviceWorker,
  reload = () => globalThis.location?.reload?.()
} = {}) {
  if (!parent || parent.querySelector("[data-pwa-update-banner]")) return null;

  const banner = document.createElement("section");
  banner.dataset.pwaUpdateBanner = "true";
  banner.className = "telemetry-controls";
  banner.setAttribute("role", "status");
  banner.setAttribute("aria-live", "polite");
  banner.hidden = true;

  const message = document.createElement("span");
  message.className = "telemetry-note";
  message.textContent = "Update ready — reload to load the latest version.";

  let triggerUpdate = null;
  const updateBtn = document.createElement("button");
  updateBtn.type = "button";
  updateBtn.className = "telemetry-action";
  updateBtn.textContent = "UPDATE & RELOAD";
  updateBtn.disabled = true;
  updateBtn.addEventListener("click", () => {
    if (!triggerUpdate) return;
    updateBtn.disabled = true;
    message.textContent = "Applying update…";
    triggerUpdate();
  });

  const dismissBtn = document.createElement("button");
  dismissBtn.type = "button";
  dismissBtn.className = "telemetry-action";
  dismissBtn.textContent = "DISMISS";
  dismissBtn.addEventListener("click", () => {
    banner.hidden = true;
  });

  banner.append(message, updateBtn, dismissBtn);
  parent.appendChild(banner);

  const watcher = watchServiceWorkerUpdates({
    serviceWorker,
    onUpdateReady: (applyUpdate) => {
      triggerUpdate = applyUpdate;
      updateBtn.disabled = false;
      message.textContent = "Update ready — reload to load the latest version.";
      banner.hidden = false;
    },
    onControllerChange: () => {
      reload();
    }
  });

  return Object.freeze({
    destroy: () => {
      watcher.stop();
      banner.remove();
    }
  });
}
