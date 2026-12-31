// ORACLE unified interface theme controller.
// The legacy classic skin has been removed; this module keeps the unified
// modern workspace active and automatically clears any old 'classic' setting.
export const THEME_STORAGE_KEY = "oracle-ui-theme";
export const DEFAULT_THEME = "jarvis";
export const THEME_LABELS = Object.freeze({
  jarvis: "ORACLE"
});

export function normalizeTheme() {
  return DEFAULT_THEME;
}

function defaultStorage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}

function clearLegacyClassic(storage) {
  try {
    if (storage?.getItem?.(THEME_STORAGE_KEY) === "classic") {
      if (typeof storage.removeItem === "function") storage.removeItem(THEME_STORAGE_KEY);
      else storage.setItem?.(THEME_STORAGE_KEY, DEFAULT_THEME);
    }
  } catch { /* private mode or blocked storage */ }
}

export function readStoredTheme(storage) {
  clearLegacyClassic(storage);
  return DEFAULT_THEME;
}

export function createThemeController({
  documentRef = globalThis.document,
  storage = defaultStorage(),
  eventTarget = null
} = {}) {
  if (!documentRef?.documentElement) throw new TypeError("Theme controller needs a document element.");
  const target = eventTarget || documentRef.defaultView || globalThis;
  const listeners = new Set();
  let theme = DEFAULT_THEME;

  function notify() {
    const detail = { theme };
    if (typeof target.CustomEvent === "function" && typeof target.dispatchEvent === "function") {
      target.dispatchEvent(new target.CustomEvent("oracle:theme-change", { detail }));
    }
    for (const listener of [...listeners]) listener(detail);
  }

  function apply() {
    theme = DEFAULT_THEME;
    documentRef.documentElement.dataset.uiTheme = DEFAULT_THEME;
    clearLegacyClassic(storage);
    notify();
    return theme;
  }

  apply();

  return {
    getTheme: () => theme,
    setTheme: () => apply(),
    toggle: () => apply(),
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    button: null
  };
}

export function mountThemeControl(options = {}) {
  const documentRef = options.documentRef || globalThis.document;
  if (!documentRef?.documentElement) return null;
  return createThemeController({ ...options, documentRef });
}

if (typeof document !== "undefined" && typeof document.querySelector === "function") {
  const mount = () => mountThemeControl();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
}
