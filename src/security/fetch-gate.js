/** Blocks app-issued cross-origin fetch() calls unless the offline gate is open. */
export function installOfflineFetchGate({ target = globalThis, isOnline, baseUrl, allowedOrigins = [] } = {}) {
  if (!target || typeof target.fetch !== "function" || typeof isOnline !== "function") return () => {};
  const origin = new URL(baseUrl || target.location?.href || "http://localhost/").origin;
  const localOrigins = new Set();
  for (const value of Array.isArray(allowedOrigins) ? allowedOrigins : []) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol === "http:" && ["127.0.0.1", "localhost"].includes(parsed.hostname)) localOrigins.add(parsed.origin);
    } catch {}
  }
  const originalFetch = target.fetch.bind(target);
  const guardedFetch = (input, init) => {
    let requestUrl;
    try {
      const value = typeof input === "string" || input instanceof URL ? input : input?.url;
      requestUrl = new URL(value, baseUrl || target.location?.href || origin);
    } catch {
      return Promise.reject(new TypeError("Invalid network request URL."));
    }
    if (requestUrl.origin !== origin && !localOrigins.has(requestUrl.origin) && !isOnline()) {
      return Promise.reject(new TypeError("Network access is offline."));
    }
    return originalFetch(input, init);
  };
  target.fetch = guardedFetch;
  return () => { if (target.fetch === guardedFetch) target.fetch = originalFetch; };
}
