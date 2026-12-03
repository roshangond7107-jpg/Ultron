import { createMemoryStore } from "../memory/memory-store.js";
import { createToolRegistry } from "../tools/tool-registry.js";
import { detectCapabilities, captureCameraFrame, requestNotificationPermission } from "./device-capabilities.js";

/**
 * Lightweight runtime bridge. It does not replace the legacy UI or command
 * engine. Permissions are never requested during startup.
 */
const memory = createMemoryStore({ namespace: "ultron" });
const tools = createToolRegistry();

tools.register("runtime.capabilities", () => detectCapabilities(), "Read available browser capabilities without requesting permissions.");
tools.register("device.camera-frame", () => captureCameraFrame(), "Capture one camera frame after an explicit user action.");
tools.register("device.notification-permission", () => requestNotificationPermission(), "Request notification permission after an explicit user action.");

const runtime = Object.freeze({
  version: "0.4.0",
  getMode() {
    try { return localStorage.getItem("oracle_mode") === "ULTRON" ? "ULTRON" : "ORACLE"; }
    catch { return "ORACLE"; }
  },
  memory: Object.freeze({
    get: (key, fallback = null) => memory.get(key, fallback),
    set: (key, value) => memory.set(key, value),
    remove: key => memory.remove(key)
  }),
  listTools: () => tools.list(),
  runTool: (name, input) => tools.invoke(name, input),
  capabilities: () => detectCapabilities()
});

if (typeof window !== "undefined") {
  Object.defineProperty(window, "ULTRON", { value: runtime, configurable: false, writable: false });
  window.dispatchEvent(new CustomEvent("ultron:ready", { detail: { version: runtime.version } }));
}

export { runtime };
