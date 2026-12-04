import { createCommandContract } from "../core/command-contract.js";
import { createPermissionManager, PERMISSION_LEVELS } from "../security/permissions.js";
import { createAuditLog } from "../security/audit-log.js";

const summarizeInput = input => input === null || input === undefined ? "input=null"
  : Array.isArray(input) ? "input=array; itemCount=" + Math.min(input.length, 9999)
  : typeof input === "object" ? "input=object; fieldCount=" + Math.min(Object.keys(input).length, 9999)
  : typeof input === "string" ? "input=string; length=" + Math.min(input.length, 9999)
  : "input=" + typeof input;

/** The tool registry delegates all registration and execution to the shared command contract. */
export function createToolRegistry({ permissions = createPermissionManager(), auditLog } = {}) {
  const localAudit = auditLog && typeof auditLog.list === "function" ? auditLog : createAuditLog();
  const externalAudit = auditLog && typeof auditLog.list !== "function" ? auditLog : null;
  const contract = createCommandContract({ permissions, auditLog: localAudit });
  let locked = false;
  return Object.freeze({
    register(command, handler, description = "", permissionLevel = PERMISSION_LEVELS.ASK_FIRST) {
      if (locked) throw new Error("Tool registration is disabled by the emergency lock.");
      return contract.register(typeof command === "string"
        ? { name: command, handler, description, permissionLevel }
        : command);
    },
    list() { return locked ? [] : contract.list(); },
    async invoke(name, input, options) {
      if (locked) throw new Error("Tool execution is disabled by the emergency lock.");
      const permissionLevel = permissions.getPermission(name);
      const allowed = permissionLevel !== PERMISSION_LEVELS.BLOCKED &&
        (permissionLevel !== PERMISSION_LEVELS.ASK_FIRST || options?.approved === true);
      if (externalAudit && allowed) await externalAudit.append({ actor: "assistant", tool: name, argsSummary: summarizeInput(input), result: "execution-started" });
      try {
        const result = await contract.execute(name, input, options);
        if (externalAudit && result.status === "completed") await externalAudit.append({ actor: "assistant", tool: name, argsSummary: summarizeInput(input), result: "execution-succeeded" });
        else if (externalAudit && result.status !== "completed") await externalAudit.append({ actor: "assistant", tool: name, argsSummary: summarizeInput(input), result: result.status });
        return result.status === "completed" ? result.result : result;
      } catch (error) {
        if (externalAudit && allowed) await externalAudit.append({ actor: "assistant", tool: name, argsSummary: summarizeInput(input), result: "execution-failed" });
        throw error;
      }
    },
    lock() { locked = true; },
    isLocked() { return locked; },
    contract,
    permissions,
    auditLog: localAudit
  });
}
