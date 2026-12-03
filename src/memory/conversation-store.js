/**
 * Small, local-only conversation history.
 * Stores plain text only; no network sync and no automatic secret redaction claim.
 */
const DEFAULT_LIMIT = 100;
export function createConversationStore({
  storage = globalThis.localStorage,
  key = "ultron:conversation",
  limit = DEFAULT_LIMIT
} = {}) {
  const max = Math.max(1, Math.min(500, Number.isFinite(limit) ? Math.floor(limit) : DEFAULT_LIMIT));
  const read = () => {
    try {
      const parsed = JSON.parse(storage?.getItem(key) || "[]");
      return Array.isArray(parsed) ? parsed.filter(item =>
        item && (item.role === "user" || item.role === "assistant") &&
        typeof item.content === "string"
      ).slice(-max) : [];
    } catch { return []; }
  };
  const write = items => {
    try { storage?.setItem(key, JSON.stringify(items.slice(-max))); return true; }
    catch { return false; }
  };
  return Object.freeze({
    list() { return read(); },
    append(role, content) {
      if (role !== "user" && role !== "assistant") throw new TypeError("Invalid conversation role");
      if (typeof content !== "string" || !content.trim()) throw new TypeError("Conversation content must be non-empty text");
      const item = Object.freeze({ role, content: content.trim(), at: Date.now() });
      const items = read();
      items.push(item);
      return write(items) ? item : null;
    },
    clear() {
      try { storage?.removeItem(key); return true; }
      catch { return false; }
    }
  });
}
