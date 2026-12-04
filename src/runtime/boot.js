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
import { createStudyWorkspace } from "../study/study-workspace.js";
import { createSessionRegistry } from "../security/session-registry.js";
import { createEmergencyLock } from "../security/emergency-lock.js";
import { publishRuntime } from "./publish-runtime.js";

const memory = createMemoryStore({ namespace: "ultron" });
const conversation = createConversationStore({ key: "ultron:conversation", limit: 100 });
const tools = createToolRegistry();
const sessions = createSessionRegistry();
const runtimeSession = sessions.open();
const emergencyLock = createEmergencyLock({ registry: tools, sessions });
const memoryContext = createMemoryContextRetriever({ enabled: false, maxItems: 5, maxChars: 1800 });
const ai = createConversationEngine({ getProfile: () => getIdentityProfile(runtime.getMode()) });
const agents = createAgentOrchestrator({ registry: tools, maxSteps: 8 });
const studyWorkspace = createStudyWorkspace();

tools.register("runtime.capabilities", () => detectCapabilities(), "Read browser capabilities without requesting permissions.");
tools.register("device.camera-frame", () => captureCameraFrame(), "Capture one camera frame after an explicit user action.");
tools.register("device.notification-permission", () => requestNotificationPermission(), "Request notification permission after an explicit user action.");

const runtime = Object.freeze({
  version: "0.8.0",
  getNetworkMode() { try { return localStorage.getItem("oracle_stay_offline") === "true" ? "offline" : "auto"; } catch { return "auto"; } },
  setNetworkMode(mode) { const offline = mode === "offline"; try { localStorage.setItem("oracle_stay_offline", String(offline)); } catch {} applyServiceWorkerNetworkMode(offline); if (offline) ai.clearProvider(); else connectSameOriginAI(); updateProviderStatus(); return offline ? "offline" : "auto"; },
  study: studyWorkspace,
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
  conversation: Object.freeze({
    list: () => conversation.list(),
    append: (role, content) => conversation.append(role, content),
    clear: () => conversation.clear()
  }),
  listTools: () => tools.list(),
  runTool: async (name, input) => {
    if (!sessions.isActive(runtimeSession)) throw new Error("Runtime session revoked by the emergency lock.");
    return await tools.invoke(name, input);
  },
  emergencyLock: () => emergencyLock.engage(),
  isEmergencyLocked: () => emergencyLock.isLocked(),
  capabilities: () => detectCapabilities(),
  diagnostics: () => runDiagnostics(),
  ai: Object.freeze({
    ask: (input, options) => sessions.isActive(runtimeSession)
      ? ai.ask(input, options)
      : Promise.resolve({ ok: false, code: "session-revoked", text: "This runtime session has been revoked by the emergency lock." }),
    status: () => ai.status()
  }),
  memoryContext: Object.freeze({
    enable: () => memoryContext.enable(),
    disable: () => memoryContext.disable(),
    isEnabled: () => memoryContext.isEnabled(),
    retrieve: query => memoryContext.retrieve(query)
  }),
  agents: Object.freeze({
    createPlan: steps => agents.createPlan(steps),
    execute: (plan, options) => agents.execute(plan, options)
  })
});

function applyServiceWorkerNetworkMode(offline) {
  if (!("serviceWorker" in navigator)) return;
  const message={type:"ORACLE_NETWORK_MODE",offline:!!offline};
  navigator.serviceWorker.controller?.postMessage(message);
  navigator.serviceWorker.ready.then(registration=>registration.active?.postMessage(message)).catch(()=>{});
}
async function connectSameOriginAI() {
  if (runtime.getNetworkMode() === "offline" || typeof fetch !== "function") { ai.clearProvider(); updateProviderStatus(); return false; }
  try {
    const health = await fetch("/api/health", { headers: { accept: "application/json" } });
    if (!health.ok || !(await health.json()).aiConfigured) return false;
    ai.setProvider("same-origin-api", async request => {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ mode: request.mode, language: request.language, preferences: request.preferences, messages: request.messages }),
        signal: request.signal
      });
      if (!response.ok) throw new Error("AI gateway request failed");
      return response.json();
    });
    updateProviderStatus();
    return true;
  } catch {
    return false;
  }
}

function updateProviderStatus() {
  const node = document.querySelector("[data-ai-provider-status]");
  if (!node) return;
  node.textContent = ai.status().configured ? "AI GATEWAY · READY" : "AI GATEWAY · NOT CONFIGURED";
}

function mountRuntimeControls(panel) {
  if (panel.querySelector("[data-runtime-controls]")) return;
  const controls = document.createElement("div");
  controls.dataset.runtimeControls = "true";
  controls.className = "telemetry-controls";
  const provider = document.createElement("p");
  provider.className = "telemetry-note";
  provider.dataset.aiProviderStatus = "true";
  provider.textContent = "AI GATEWAY · CHECKING";
  const memoryButton = document.createElement("button");
  memoryButton.type = "button";
  memoryButton.className = "telemetry-action";
  memoryButton.textContent = "ENABLE LOCAL CONTEXT";
  memoryButton.setAttribute("aria-pressed", "false");
  memoryButton.addEventListener("click", () => {
    const enabled = !memoryContext.isEnabled();
    if (enabled) memoryContext.enable(); else memoryContext.disable();
    memoryButton.textContent = enabled ? "DISABLE LOCAL CONTEXT" : "ENABLE LOCAL CONTEXT";
    memoryButton.setAttribute("aria-pressed", String(enabled));
  });
  const diagnosticsButton = document.createElement("button");
  diagnosticsButton.type = "button";
  diagnosticsButton.className = "telemetry-action";
  diagnosticsButton.textContent = "RUN DIAGNOSTICS";
  diagnosticsButton.addEventListener("click", () => {
    const output = document.createElement("pre");
    output.className = "telemetry-diagnostics";
    output.textContent = Object.entries(runDiagnostics()).map(([key, value]) => key + ": " + value).join("\n");
    const old = controls.querySelector("pre");
    if (old) old.replaceWith(output); else controls.appendChild(output);
  });
  const lockButton = document.createElement("button");
  lockButton.type = "button";
  lockButton.className = "telemetry-action";
  lockButton.textContent = "EMERGENCY LOCK";
  lockButton.setAttribute("aria-label", "Lock the current ORACLE runtime and revoke active sessions");
  const lockStatus = document.createElement("p");
  lockStatus.className = "telemetry-note";
  lockStatus.setAttribute("role", "status");
  lockStatus.setAttribute("aria-live", "polite");
  const renderLockState = () => {
    const locked = runtime.isEmergencyLocked();
    lockButton.disabled = locked;
    lockButton.textContent = locked ? "RUNTIME LOCKED" : "EMERGENCY LOCK";
    lockStatus.textContent = locked ? "Runtime is locked. Reloading starts a new in-memory session." : "Locks tool access and revokes the current runtime sessions. This cannot be undone without reloading the page.";
  };
  lockButton.addEventListener("click", () => {
    if (runtime.isEmergencyLocked()) return renderLockState();
    if (typeof window.confirm !== "function") {
      lockStatus.textContent = "Confirmation is unavailable; the runtime was not locked.";
      return;
    }
    if (!window.confirm("Engage the emergency lock? Active runtime sessions will be revoked, and tool/AI actions will be blocked until this page is reloaded.")) return;
    const result = runtime.emergencyLock();
    renderLockState();
    lockStatus.textContent = "Emergency lock engaged. " + Number(result?.revokedSessions || 0) + " active session(s) revoked. Reloading starts a new in-memory session.";
  });
  renderLockState();
  controls.append(provider, memoryButton, diagnosticsButton, lockButton, lockStatus);
  panel.appendChild(controls);
}

function mountTelemetry() {
  if (!globalThis.document || document.getElementById("ultron-telemetry")) return;
  const panel = document.createElement("section");
  panel.id = "ultron-telemetry";
  panel.className = "telemetry";
  panel.setAttribute("aria-label", "Assistant system status");
  panel.innerHTML = '<div class="telemetry-head"><span>LIVE SYSTEMS</span><span class="telemetry-live"><i></i> ONLINE</span></div><div class="telemetry-grid"><div class="telemetry-card"><small>IDENTITY</small><strong data-telemetry="mode">ORACLE</strong></div><div class="telemetry-card"><small>RUNTIME</small><strong>v0.8.0</strong></div><div class="telemetry-card"><small>DEVICE APIs</small><strong data-telemetry="apis">SCANNING</strong></div><div class="telemetry-card"><small>MEMORY</small><strong>LOCAL</strong></div></div>';
  const chips = document.getElementById("chips");
  if (chips?.parentNode) chips.parentNode.insertBefore(panel, chips);
  const mode = panel.querySelector('[data-telemetry="mode"]');
  const apis = panel.querySelector('[data-telemetry="apis"]');
  const update = () => {
    if (mode) mode.textContent = runtime.getMode();
    if (apis) {
      const caps = detectCapabilities();
      const count = Object.entries(caps).filter(([key, value]) => key !== "secureContext" && value).length;
      apis.textContent = String(count).padStart(2, "0") + " AVAILABLE";
    }
  };
  update();
  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(update).observe(document.documentElement, { attributes: true, attributeFilter: ["data-assistant-mode"] });
  }
  // Mount the safety control first. A nonessential memory widget must not
  // prevent the emergency-lock control from appearing.
  try { mountRuntimeControls(panel); }
  catch (error) { console.error("ORACLE runtime controls failed to mount.", error); }
  try { mountMemoryDashboard(); }
  catch (error) { console.error("ORACLE memory dashboard failed to mount.", error); }
  connectSameOriginAI().then(updateProviderStatus);
}

if (typeof window !== "undefined") {
  const mountSafely = () => {
    try { mountTelemetry(); }
    catch (error) {
      console.error("ORACLE telemetry failed to mount after runtime publication.", error);
      window.dispatchEvent(new CustomEvent("ultron:mount-error", { detail: { message: String(error?.message || error) } }));
    }
  };
  publishRuntime({
    windowRef: window,
    runtime,
    mount: () => {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountSafely, { once: true });
      else mountSafely();
    }
  });
  applyServiceWorkerNetworkMode(runtime.getNetworkMode() === "offline");
}

export { runtime, connectSameOriginAI };
