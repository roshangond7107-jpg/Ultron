/**
 * Local, per-provider opt-in. Consent is bound to the provider model so a
 * server-side model change requires fresh approval. No credentials are stored.
 */
const PROVIDER_ID = /^[a-z][a-z0-9_-]{1,30}$/i;

export function createProviderConsentStore({ storage, key = "oracle:provider-consents" } = {}) {
  if (storage === undefined) {
    try { storage = globalThis.localStorage; } catch { storage = null; }
  }
  let saved = {};
  try {
    const parsed = JSON.parse(storage?.getItem(key) || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) saved = parsed;
  } catch {}

  function valid(id, model) {
    return typeof id === "string" && PROVIDER_ID.test(id) &&
      typeof model === "string" && model.trim().length > 0 && model.length <= 120;
  }
  function has(id, model) {
    return valid(id, model) && saved[id] === model;
  }
  function set(id, model, enabled) {
    if (!valid(id, model) || typeof enabled !== "boolean") {
      throw new TypeError("A valid provider, model and consent decision are required.");
    }
    if (enabled) saved[id] = model;
    else delete saved[id];
    try { storage?.setItem(key, JSON.stringify(saved)); } catch {}
    return has(id, model);
  }
  function clear() {
    saved = {};
    try { storage?.removeItem(key); } catch {}
  }
  return Object.freeze({ has, set, clear, list: () => Object.freeze({ ...saved }) });
}
