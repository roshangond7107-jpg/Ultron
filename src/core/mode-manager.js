/**
 * ORACLE / ULTRON identity manager.
 * Framework-free module. Shared application state is intentionally external.
 */
export const MODES = Object.freeze({ ORACLE: "ORACLE", ULTRON: "ULTRON" });
const STORAGE_KEY = "oracle_mode";

export function normalizeMode(value) {
  return String(value || "").trim().toUpperCase() === MODES.ULTRON
    ? MODES.ULTRON : MODES.ORACLE;
}

export function createModeManager({ storage = globalThis.localStorage, onChange = () => {} } = {}) {
  let current = MODES.ORACLE;
  try { current = normalizeMode(storage?.getItem(STORAGE_KEY)); } catch {}
  const getMode = () => current;
  const setMode = (next) => {
    current = normalizeMode(next);
    try { storage?.setItem(STORAGE_KEY, current); } catch {}
    onChange(current);
    return current;
  };
  return Object.freeze({ getMode, setMode, toggle: () => setMode(current === MODES.ORACLE ? MODES.ULTRON : MODES.ORACLE) });
}
