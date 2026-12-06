/**
 * Watches a registered service worker for waiting updates and notifies the UI
 * instead of reloading or replacing the active worker silently.
 */
export function watchServiceWorkerUpdates({
  serviceWorker = globalThis.navigator?.serviceWorker,
  onUpdateReady = () => {},
  onControllerChange = () => {}
} = {}) {
  if (!serviceWorker || typeof serviceWorker.getRegistration !== "function") {
    return Object.freeze({ applyUpdate: () => false, stop: () => {} });
  }

  let stopped = false;
  let waitingWorker = null;
  let activeRegistration = null;
  let reloadRequested = false;
  let controllerChanged = false;
  const cleanups = [];

  const notifyReady = (worker) => {
    if (stopped || !worker || !serviceWorker.controller) return;
    waitingWorker = worker;
    onUpdateReady(applyUpdate);
  };

  function applyUpdate() {
    if (stopped || !waitingWorker || typeof waitingWorker.postMessage !== "function") return false;
    reloadRequested = true;
    waitingWorker.postMessage({ type: "ORACLE_SKIP_WAITING" });
    return true;
  }

  const handleControllerChange = () => {
    if (stopped || !reloadRequested || controllerChanged) return;
    controllerChanged = true;
    onControllerChange();
  };
  if (typeof serviceWorker.addEventListener === "function") {
    serviceWorker.addEventListener("controllerchange", handleControllerChange);
    cleanups.push(() => serviceWorker.removeEventListener?.("controllerchange", handleControllerChange));
  }

  const watchInstalling = (worker) => {
    if (!worker || typeof worker.addEventListener !== "function") return;
    const onStateChange = () => {
      if (worker.state === "installed") notifyReady(worker);
    };
    worker.addEventListener("statechange", onStateChange);
    cleanups.push(() => worker.removeEventListener?.("statechange", onStateChange));
  };

  const attachRegistration = (registration) => {
    if (stopped || !registration) return;
    activeRegistration = registration;
    if (registration.waiting) notifyReady(registration.waiting);
    if (registration.installing) watchInstalling(registration.installing);
    const onUpdateFound = () => watchInstalling(registration.installing);
    if (typeof registration.addEventListener === "function") {
      registration.addEventListener("updatefound", onUpdateFound);
      cleanups.push(() => activeRegistration?.removeEventListener?.("updatefound", onUpdateFound));
    }
  };

  Promise.resolve(serviceWorker.getRegistration())
    .then((registration) => {
      if (registration) {
        attachRegistration(registration);
      } else if (serviceWorker.ready) {
        return Promise.resolve(serviceWorker.ready).then(attachRegistration);
      }
    })
    .catch(() => {});

  return Object.freeze({
    applyUpdate,
    stop: () => {
      stopped = true;
      for (const cleanup of cleanups) {
        try { cleanup(); } catch {}
      }
    }
  });
}
