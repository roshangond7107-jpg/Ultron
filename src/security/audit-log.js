/** Size-limited, local-only audit history. Command inputs and results are never stored. */
const clean = (value, limit = 100) => String(value ?? "").replace(/[\r\n\t]/g, " ").trim().slice(0, limit);
const MAX_SERIALIZED_CHARS = 1_000_000;

export function createAuditLog({ storage, key = "oracle:security-audit", maxEntries = 500, now = () => Date.now() } = {}) {
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = null; } }
  const limit = Math.max(1, Math.min(5000, Math.floor(Number(maxEntries) || 500)));
  function read() {
    try {
      const raw = storage?.getItem(key) || "[]";
      if (raw.length > MAX_SERIALIZED_CHARS) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(x => x && Number.isFinite(x.at) && typeof x.command === "string" && typeof x.outcome === "string").slice(-limit) : [];
    } catch { return []; }
  }
  function append({ command, permissionLevel, outcome }) {
    const entry = Object.freeze({
      at: Number(now()),
      command: clean(command),
      permissionLevel: clean(permissionLevel, 20),
      outcome: clean(outcome, 40)
    });
    if (!Number.isFinite(entry.at) || !entry.command) return false;
    const entries = [...read(), entry].slice(-limit);
    try {
      let serialized = JSON.stringify(entries);
      while (entries.length > 1 && serialized.length > MAX_SERIALIZED_CHARS) { entries.shift(); serialized = JSON.stringify(entries); }
      if (serialized.length > MAX_SERIALIZED_CHARS) return false;
      storage?.setItem(key, serialized);
      return true;
    } catch { return false; }
  }
  function list() { return Object.freeze(read().map(entry => Object.freeze({ ...entry }))); }
  function clear() { try { storage?.removeItem(key); return true; } catch { return false; } }
  return Object.freeze({ append, list, clear, maxEntries: limit });
}
