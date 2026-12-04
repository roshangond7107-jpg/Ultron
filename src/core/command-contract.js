import { PERMISSION_LEVELS } from "../security/permissions.js";

const ID = /^[a-z][a-z0-9._-]{1,63}$/i;
const LEVELS = new Set(Object.values(PERMISSION_LEVELS));

/** The shared registration and execution boundary for all assistant commands. */
export function createCommandContract({ permissions, auditLog } = {}) {
  if (!permissions || typeof permissions.getPermission !== "function" || typeof permissions.registerAction !== "function" || typeof auditLog?.append !== "function") {
    throw new TypeError("Command contract requires permission and audit services.");
  }
  const commands = new Map();

  function register({ name, permissionLevel, handler, description = "" } = {}) {
    if (typeof name !== "string" || !ID.test(name) || typeof handler !== "function" || !LEVELS.has(permissionLevel)) {
      throw new TypeError("A valid command name, permission level and handler are required.");
    }
    const commandName = name.toLowerCase();
    if (commands.has(commandName)) throw new Error("Command already registered: " + name);
    commands.set(commandName, Object.freeze({ name: commandName, permissionLevel, handler, description: String(description).slice(0, 240) }));
    permissions.registerAction(commandName, permissionLevel);
    return commandName;
  }

  async function execute(name, input, options = {}) {
    const commandName = typeof name === "string" ? name.toLowerCase() : name;
    const command = commands.get(commandName);
    if (!command) throw new Error("Unknown command: " + String(name));
    const permissionLevel = permissions.getPermission(commandName);
    if (permissionLevel === PERMISSION_LEVELS.BLOCKED) {
      auditLog.append({ command: commandName, permissionLevel, outcome: "blocked" });
      return Object.freeze({ status: "blocked", command: commandName });
    }
    if (permissionLevel === PERMISSION_LEVELS.ASK_FIRST && options?.approved !== true) {
      auditLog.append({ command: commandName, permissionLevel, outcome: "approval-required" });
      return Object.freeze({ status: "approval-required", command: commandName });
    }
    try {
      const result = await command.handler(input, options);
      auditLog.append({ command: commandName, permissionLevel, outcome: "completed" });
      return Object.freeze({ status: "completed", command: commandName, result });
    } catch (error) {
      auditLog.append({ command: commandName, permissionLevel, outcome: "failed" });
      throw error;
    }
  }

  return Object.freeze({
    register,
    execute,
    list: () => Object.freeze([...commands.values()].map(({ name, description }) => Object.freeze({ name, permissionLevel: permissions.getPermission(name), description })))
  });
}
