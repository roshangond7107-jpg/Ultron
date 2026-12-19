// Local-only interface theme control. ORACLE/ULTRON identity and every feature
// stay intact; this only switches the holographic HUD skin against the classic one.
export const THEME_STORAGE_KEY = "oracle-ui-theme";
export const DEFAULT_THEME = "jarvis";
export const THEME_LABELS = {
  jarvis: "THEME · JARVIS HUD",
  classic: "THEME · CLASSIC"
};

export function normalizeTheme(value) {
  return value === "classic" ? "classic" : DEFAULT_THEME;
}

function defaultStorage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}

export function readStoredTheme(storage) {
  try { return normalizeTheme(storage?.getItem?.(THEME_STORAGE_KEY)); }
  catch { return DEFAULT_THEME; }
}

export function createThemeController({
  documentRef = globalThis.document,
  storage = defaultStorage(),
  button = null,
  eventTarget = null
} = {}) {
  if (!documentRef?.documentElement) throw new TypeError("Theme controller needs a document element.");
  const target = eventTarget || documentRef.defaultView || globalThis;
  const listeners = new Set();
  let theme = readStoredTheme(storage);

  function notify() {
    const detail = { theme };
    if (typeof target.CustomEvent === "function" && typeof target.dispatchEvent === "function") {
      target.dispatchEvent(new target.CustomEvent("oracle:theme-change", { detail }));
    }
    for (const listener of [...listeners]) listener(detail);
  }

  function apply(next, persist = true) {
    theme = normalizeTheme(next);
    documentRef.documentElement.dataset.uiTheme = theme;
    if (button) {
      button.textContent = THEME_LABELS[theme];
      button.setAttribute("aria-label", `Switch interface theme (current: ${theme})`);
      button.setAttribute("aria-pressed", String(theme === DEFAULT_THEME));
      if (button.dataset) button.dataset.theme = theme;
    }
    if (persist) {
      try { storage?.setItem?.(THEME_STORAGE_KEY, theme); } catch { /* private mode: session-only theme */ }
    }
    notify();
    return theme;
  }

  apply(theme, false);

  return {
    getTheme: () => theme,
    setTheme: next => apply(next),
    toggle: () => apply(theme === DEFAULT_THEME ? "classic" : DEFAULT_THEME),
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    button
  };
}

export function mountThemeControl(options = {}) {
  const documentRef = options.documentRef || globalThis.document;
  if (!documentRef?.documentElement) return null;
  const header = options.mount || documentRef.querySelector?.("header") || null;
  let button = options.button || null;
  if (!button && header && typeof documentRef.createElement === "function") {
    button = documentRef.createElement("button");
    button.type = "button";
    button.id = "themeToggle";
    button.className = "hud-mini-btn theme-toggle";
    header.appendChild(button);
  }
  const controller = createThemeController({ ...options, documentRef, button });
  button?.addEventListener?.("click", () => controller.toggle());
  return controller;
}

if (typeof document !== "undefined" && typeof document.querySelector === "function") {
  const mount = () => mountThemeControl();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
}
