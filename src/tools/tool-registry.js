/**
 * Explicit allow-list for assistant capabilities.
 * Tools must be registered deliberately; arbitrary strings never execute.
 */
const TOOL_NAME = /^[a-z][a-z0-9._-]{1,48}$/i;

function safeToolName(name) {
  return typeof name === "string" && TOOL_NAME.test(name) ? name : "unknown";
}

function summarizeInput(input) {
  if (input === null || input === undefined) return "input=null";
  if (Array.isArray(input)) return "input=array; itemCount=" + Math.min(input.length, 9999);
  if (typeof input === "object") {
    try { return "input=object; fieldCount=" + Math.min(Object.keys(input).length, 9999); }
    catch { return "input=object"; }
  }
  if (typeof input === "string") return "input=string; length=" + Math.min(input.length, 9999);
  return "input=" + typeof input;
}

export function createToolRegistry({ auditLog = null } = {}) {
  if (auditLog !== null && typeof auditLog?.append !== "function") {
    throw new TypeError("Audit log must provide an append function.");
  }
  const tools = new Map();
  let locked = false;

  async function record(event) {
    if (auditLog) await auditLog.append(event);
  }

  return Object.freeze({
    register(name, handler, description = "") {
      if (locked) throw new Error("Tool registration is disabled by the emergency lock.");
      if (!TOOL_NAME.test(name) || typeof handler !== "function") {
        throw new TypeError("Invalid tool registration");
      }
      if (tools.has(name)) throw new Error(`Tool already registered: ${name}`);
      tools.set(name, Object.freeze({ handler, description: String(description) }));
    },
    list() { return locked ? [] : [...tools.entries()].map(([name, item]) => ({ name, description: item.description })); },
    lock() { locked = true; },
    isLocked() { return locked; },
    async invoke(name, input, { signal } = {}) {
      const auditTool = safeToolName(name);
      const argsSummary = summarizeInput(input);
      if (locked) {
        await record({ actor: "system", tool: auditTool, argsSummary, result: "denied-locked" });
        throw new Error("Tool execution is disabled by the emergency lock.");
      }
      const tool = tools.get(name);
      if (!tool) {
        await record({ actor: "system", tool: auditTool, argsSummary, result: "denied-unregistered" });
        throw new Error(`Unknown tool: ${name}`);
      }

      const event = { actor: "assistant", tool: name, argsSummary };
      await record({ ...event, result: "execution-started" });
      let result;
      try {
        if (signal?.aborted) throw new Error("Tool execution was cancelled.");
        result = await tool.handler(input, Object.freeze({ signal }));
      } catch (error) {
        try { await record({ ...event, result: "execution-failed" }); } catch {}
        throw error;
      }
      await record({ ...event, result: "execution-succeeded" });
      return result;
    }
  });
}
