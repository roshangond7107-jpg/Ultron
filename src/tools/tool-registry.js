import { createCommandContract } from "../core/command-contract.js";
import { createPermissionManager } from "../security/permissions.js";
import { createAuditLog } from "../security/audit-log.js";

/** The tool registry delegates all registration and execution to the shared command contract. */
export function createToolRegistry({ permissions = createPermissionManager(), auditLog = createAuditLog() } = {}) {
  const contract = createCommandContract({ permissions, auditLog });
  return Object.freeze({
    register: contract.register,
    list: contract.list,
    async invoke(name, input, options) {
      const result = await contract.execute(name, input, options);
      if (result.status !== "completed") return result;
      return result.result;
    },
    contract,
    permissions,
    auditLog
  });
}
