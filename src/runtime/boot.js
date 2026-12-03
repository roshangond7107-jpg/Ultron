import { createMemoryStore } from "../memory/memory-store.js";
import { createConversationStore } from "../memory/conversation-store.js";
import { createToolRegistry } from "../tools/tool-registry.js";
import { detectCapabilities, captureCameraFrame, requestNotificationPermission } from "./device-capabilities.js";
import { getIdentityProfile } from "../ai/identity-profiles.js";
import { mountMemoryDashboard } from "../ui/memory-dashboard.js";
import { createConversationEngine } from "../ai/conversation-engine.js";
import { createAgentOrchestrator } from "../agents/agent-orchestrator.js";
import { createMemoryContextRetriever } from "../memory/context-retrieval.js";
import { runDiagnostics } from "./diagnostics.js";

/**
 * Lightweight runtime bridge. It does not replace the legacy UI or command
 * engine. Permissions are never requested during startup.
 */
const memory = createMemoryStore({ namespace: "ultron" });
const conversation = createConversationStore({ key: "ultron:conversation", limit: 100 });
const tools = createToolRegistry();
const memoryContext = createMemoryContextRetriever({ enabled: false, maxItems: 5, maxChars: 1800 });
const ai = createConversationEngine({ getProfile: () => getIdentityProfile(runtime.getMode()) });
const agents = createAgentOrchestrator({ registry: tools, maxSteps: 8 });

tools.register("runtime.capabilities", () => detectCapabilities(), "Read available browser capabilities without requesting permissions.");
tools.register("device.camera-frame", () => captureCameraFrame(), "Capture one camera frame after an explicit user action.");
tools.register("device.notification-permission", () => requestNotificationPermission(), "Request notification permission after an explicit user action.");

const runtime = Object.freeze({
  version: "0.4.0",
  getIdentityProfile() { return getIdentityProfile(this.getMode()); },
  getMode() {
    try { return localStorage.getItem("oracle_mode") === "ULTRON" ? "ULTRON" : "ORACLE"; }
    catch { return "ORACLE"; }
  },
  memory: Object.freeze({
    get: (key, fallback = null) => memory.get(key, fallback),
    set: (key, value) => memory.set(key, value),
    remove: key => memory.remove(key)
  }),
  conversation: Object.freeze({ list: () => conversation.list(), append: (role, content) => conversation.append(role, content), clear: () => conversation.clear() }),
  listTools: () => tools.list(),
  runTool: (name, input) => tools.invoke(name, input),
  capabilities: () => detectCapabilities()
});


function mountTelemetry() {
  if (!globalThis.document || document.getElementById("ultron-telemetry")) return;
  const panel = document.createElement("section");
  panel.id = "ultron-telemetry";
  panel.className = "telemetry";
  panel.setAttribute("aria-label", "Assistant system status");
  panel.innerHTML = '<div class="telemetry-head"><span>LIVE SYSTEMS</span><span class="telemetry-live"><i></i> ONLINE</span></div><div class="telemetry-grid"><div class="telemetry-card"><small>IDENTITY</small><strong data-telemetry="mode">ORACLE</strong></div><div class="telemetry-card"><small>RUNTIME</small><strong>v0.4.0</strong></div><div class="telemetry-card"><small>DEVICE APIs</small><strong data-telemetry="apis">SCANNING</strong></div><div class="telemetry-card"><small>MEMORY</small><strong>LOCAL</strong></div></div>';
  const chips = document.getElementById("chips");
  if (chips?.parentNode) chips.parentNode.insertBefore(panel, chips);
  const mode = panel.querySelector('[data-telemetry="mode"]');
  const apis = panel.querySelector('[data-telemetry="apis"]');
  const update = () => {
    if (mode) mode.textContent = runtime.getMode();
    if (apis) {
      const c = detectCapabilities();
      const count = Object.entries(c).filter(([key, value]) => key !== "secureContext" && value).length;
      apis.textContent = String(count).padStart(2, "0") + " AVAILABLE";
    }
  };
  update();
  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(update).observe(document.documentElement, { attributes: true, attributeFilter: ["data-assistant-mode"] });
  }
  mountMemoryDashboard();
  mountRuntimeControls(panel);
}

if (typeof window !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountTelemetry, { once: true });
  else mountTelemetry();
  Object.defineProperty(window, "ULTRON", { value: runtime, configurable: false, writable: false });
  window.dispatchEvent(new CustomEvent("ultron:ready", { detail: { version: runtime.version } }));
}

export { runtime };
