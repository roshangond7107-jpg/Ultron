export function installServiceWorkerUpdatePrompt({
  navigatorRef = globalThis.navigator,
  documentRef = globalThis.document,
  windowRef = globalThis.window
} = {}) {
  const serviceWorker = navigatorRef?.serviceWorker;
  if (!serviceWorker || !windowRef?.isSecureContext || !documentRef?.body) return () => {};

  let hadController = Boolean(serviceWorker.controller);
  let registration = null;
  let banner = null;
  let updatePending = false;
  let disposed = false;

  const showPrompt = () => {
    if (disposed || banner?.isConnected) return;
    const panel = documentRef.createElement("section");
    panel.id = "oracle-update-banner";
    panel.setAttribute("role", "status");
    panel.setAttribute("aria-live", "polite");

    const message = documentRef.createElement("span");
    message.textContent = "A new ORACLE version is ready. Save any unsaved work, then reload to update.";

    const reload = documentRef.createElement("button");
    reload.type = "button";
    reload.textContent = "Reload now";
    reload.addEventListener("click", () => windowRef.location.reload());

    const later = documentRef.createElement("button");
    later.type = "button";
    later.textContent = "Later";
    later.addEventListener("click", () => {
      panel.remove();
      if (banner === panel) banner = null;
    });

    panel.append(message, reload, later);
    documentRef.body.append(panel);
    banner = panel;
  };

  const onControllerChange = () => {
    if (hadController) {
      updatePending = true;
      showPrompt();
    } else hadController = true;
  };

  const onVisibilityChange = () => {
    if (documentRef.visibilityState !== "visible") return;
    if (updatePending) showPrompt();
    if (registration?.update) Promise.resolve(registration.update()).catch(() => {});
  };

  const onUpdateFound = () => {
    const installing = registration?.installing;
    if (!installing?.addEventListener) return;
    installing.addEventListener("statechange", () => {
      if (installing.state === "installed" && serviceWorker.controller) {
        updatePending = true;
        showPrompt();
      }
    });
  };

  serviceWorker.addEventListener("controllerchange", onControllerChange);
  documentRef.addEventListener("visibilitychange", onVisibilityChange);

  Promise.resolve(serviceWorker.register("sw.js")).then(value => {
    if (disposed) return;
    registration = value;
    registration?.addEventListener?.("updatefound", onUpdateFound);
    if (registration?.waiting && serviceWorker.controller) showPrompt();
  }).catch(() => {});

  return () => {
    disposed = true;
    serviceWorker.removeEventListener?.("controllerchange", onControllerChange);
    documentRef.removeEventListener?.("visibilitychange", onVisibilityChange);
    banner?.remove();
    banner = null;
  };
}
