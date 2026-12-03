/**
 * Minimal namespaced local memory adapter.
 * This is a foundation only: it does not sync to a server or cloud.
 */
export function createMemoryStore({ storage = globalThis.localStorage, namespace = "ultron" } = {}) {
  const keyFor = (key) => `${namespace}:${String(key)}`;
  return Object.freeze({
    get(key, fallback = null) {
      try {
        const raw = storage?.getItem(keyFor(key));
        return raw === null || raw === undefined ? fallback : JSON.parse(raw);
      } catch { return fallback; }
    },
    set(key, value) {
      try { storage?.setItem(keyFor(key), JSON.stringify(value)); return true; }
      catch { return false; }
    },
    remove(key) {
      try { storage?.removeItem(keyFor(key)); return true; }
      catch { return false; }
    }
  });
}
