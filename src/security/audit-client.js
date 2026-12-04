const AUDIT_EVENT_PATH = "/api/audit/events";

export function createAuditClient({ fetchImpl = globalThis.fetch } = {}) {
  return Object.freeze({
    async append(event) {
      if (typeof fetchImpl !== "function") {
        throw new Error("Audit logging is unavailable; tool execution was stopped.");
      }
      if (!event || typeof event !== "object" || Array.isArray(event)) {
        throw new TypeError("Audit event must be an object.");
      }
      const payload = {
        actor: event.actor,
        tool: event.tool,
        argsSummary: event.argsSummary ?? "",
        result: event.result
      };
      if (typeof payload.actor !== "string" || typeof payload.tool !== "string" ||
          typeof payload.argsSummary !== "string" || typeof payload.result !== "string") {
        throw new TypeError("Audit event fields must be strings.");
      }
      const response = await fetchImpl(AUDIT_EVENT_PATH, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { accept: "application/json", "content-type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!response || response.ok !== true) {
        throw new Error("Audit logging is unavailable; tool execution was stopped.");
      }
      return Object.freeze({ ok: true });
    }
  });
}
