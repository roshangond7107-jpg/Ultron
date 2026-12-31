import { createMemoryStore } from "../memory/memory-store.js";
import { createPersonalMemory } from "../memory/personal-memory.js";
import { createConversationStore } from "../memory/conversation-store.js";
import { createToolRegistry } from "../tools/tool-registry.js";
import { detectCapabilities, captureCameraFrame, requestNotificationPermission } from "./device-capabilities.js";
import { getIdentityProfile } from "../ai/identity-profiles.js";
import { createProviderRouter } from "../ai/provider-router.js";
import { createProviderConsentStore } from "../ai/provider-consent.js";
import { createDeviceProfile } from "./device-profile.js";
import { mountApprovalCenter } from "../ui/approval-center.js";
import { mountPwaUpdateBanner } from "../ui/pwa-update-banner.js";
import { mountMemoryDashboard } from "../ui/memory-dashboard.js";
import { createConversationEngine } from "../ai/conversation-engine.js";
import { createAdaptiveConversationContext } from "../ai/conversation-context.js";
import { classifyRequestRoute, createResourceScheduler } from "../ai/local-router.js";
import { createProactiveScheduler } from "./proactive-scheduler.js";
import { createAgentOrchestrator } from "../agents/agent-orchestrator.js";
import { buildUiWorkflowPlan, runUiWorkflowPlan, createCommunicationWorkflowManager } from "../agents/app-workflows.js";
import { createTaskManager } from "../agents/task-manager.js";
import { createTaskJournal } from "../agents/task-journal.js";
import { createTaskJournalEventSink } from "../agents/task-journal-event-sink.js";
import { createTaskEventClient } from "../agents/task-event-client.js";
import { acknowledgeInterruptedTasks, buildRecoveryReport } from "../agents/task-recovery.js";
import { createMemoryContextRetriever } from "../memory/context-retrieval.js";
import { runDiagnostics } from "./diagnostics.js";
import { buildOfflineCapabilityMatrix, formatCapabilityMatrixText } from "./capability-matrix.js";
import { createStudyWorkspace } from "../study/study-workspace.js";
import { searchLocalKnowledge } from "../study/local-knowledge-search.js";
import { createWebResearchEngine } from "../research/web-research.js";
import { createBriefingSession, buildChatGptBrowserHandoff } from "../research/briefings-and-handoff.js";
import { PERMISSION_LEVELS, createPermissionManager } from "../security/permissions.js";
import { createAuditLog } from "../security/audit-log.js";
import { createOfflineGate } from "../security/offline-gate.js";
import { installOfflineFetchGate } from "../security/fetch-gate.js";
import { createSessionRegistry } from "../security/session-registry.js";
import { createEmergencyLock } from "../security/emergency-lock.js";
import { createAutonomyPolicy } from "../security/autonomy-policy.js";
import { createWindowsAgentClient } from "./windows-agent-client.js";
import { mountWindowsAgentPanel } from "../ui/windows-agent-panel.js";

const memory = createMemoryStore({ namespace: "ultron" });
const personalMemory = createPersonalMemory();
const conversation = createConversationStore({ key: "ultron:conversation", limit: 100 });
const permissions = createPermissionManager();
const auditLog = createAuditLog();
const tools = createToolRegistry({ permissions, auditLog });
const sessions = createSessionRegistry();
const runtimeSession = sessions.open();
const emergencyLock = createEmergencyLock({ registry: tools, sessions });
const autonomyPolicy = createAutonomyPolicy();
const memoryContext = createMemoryContextRetriever({ personalMemory, enabled: false, maxItems: 5, maxChars: 1800 });
const ai = createConversationEngine({ getProfile: () => getIdentityProfile(runtime.getMode()) });
const conversationContext = createAdaptiveConversationContext();
const resourceScheduler = createResourceScheduler({
  isHidden: () => typeof document !== "undefined" && document.hidden === true
});
const proactiveScheduler = createProactiveScheduler({
  isOnline: () => offlineGate.isOnline(),
  isLocked: () => !sessions.isActive(runtimeSession) || emergencyLock.isLocked(),
  onAudit: event => {
    try { auditLog.record?.(event); } catch {}
  }
});
const providerRouter = createProviderRouter();
const providerConsent = createProviderConsentStore();
const agents = createAgentOrchestrator({ registry: tools, maxSteps: 8 });
const taskEventClient = createTaskEventClient();
const taskJournal = createTaskJournal();
taskJournal.recoverInterrupted();
const taskJournalSink = createTaskJournalEventSink({ journal: taskJournal });
const taskManager = createTaskManager({ orchestrator: agents, onEvent: event => {
  taskJournalSink.onEvent(event);
  taskEventClient.append(event);
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("oracle:task-update", { detail: { taskId: event.taskId, type: event.type } }));
} });
const studyWorkspace = createStudyWorkspace();
const webResearch = createWebResearchEngine({
  isOnline: () => offlineGate.isOnline()
});
const briefingSession = createBriefingSession();
const windowsAgent = createWindowsAgentClient();
const communicationWorkflows = createCommunicationWorkflowManager({
  searchFiles: async args => await windowsAgent.submit("searchFiles", args)
});
const notifyWindows = result => {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("oracle:windows-agent-update"));
  return result;
};

tools.register({ name: "runtime.capabilities", handler: () => detectCapabilities(), description: "Read browser capabilities without requesting permissions.", permissionLevel: PERMISSION_LEVELS.ALLOWED });
tools.register({ name: "device.camera-frame", handler: () => captureCameraFrame(), description: "Capture one camera frame after an explicit user action.", permissionLevel: PERMISSION_LEVELS.ASK_FIRST });
tools.register({ name: "device.notification-permission", handler: () => requestNotificationPermission(), description: "Request notification permission after an explicit user action.", permissionLevel: PERMISSION_LEVELS.ASK_FIRST });

const offlineGate = createOfflineGate({ onChange: online => {
  applyServiceWorkerNetworkMode(!online);
  autonomyPolicy.setSensorActive("network", online);
  if (online) connectSameOriginAI(); else ai.clearProvider();
  updateProviderStatus();
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("oracle:network-mode", { detail: { mode: online ? "online" : "offline" } }));
} });
if (typeof window !== "undefined") installOfflineFetchGate({ target: window, isOnline: () => offlineGate.isOnline(), baseUrl: window.location.href, allowedOrigins: ["http://127.0.0.1:4317"] });
let networkModeRevision = 0;

const runtime = Object.freeze({
  version: "0.8.0",
  getNetworkMode() { return offlineGate.isOnline() ? "online" : "offline"; },
  isOnline() { return offlineGate.isOnline(); },
  goOnline(phrase) { return offlineGate.goOnline(phrase); },
  goOffline() { return offlineGate.goOffline(); },
  remainingOnlineMs() { return offlineGate.remainingMs(); },
  setNetworkMode(mode, phrase) { if (mode === "offline") { offlineGate.goOffline(); return "offline"; } return mode === "online" && offlineGate.goOnline(phrase) ? "online" : "offline"; },
  study: studyWorkspace,
  workflows: Object.freeze({
    buildUiPlan: buildUiWorkflowPlan,
    runUiPlan: plan => runUiWorkflowPlan(plan, { submitAction: (action, args) => runtime.windows.submit(action, args) }),
    communication: communicationWorkflows
  }),
  research: webResearch,
  briefing: briefingSession,
  chatgptHandoff: (prompt, options = {}) => buildChatGptBrowserHandoff(prompt, {
    isOnline: offlineGate.isOnline(),
    ...options
  }),
  knowledgeSearch: (query, options = {}) => searchLocalKnowledge(query, {
    knowledgeStore: studyWorkspace?.knowledgeStore || null,
    personalMemory,
    ...options
  }),
  windows: Object.freeze({
    connect: async token => notifyWindows(await windowsAgent.connect(token)),
    disconnect: () => notifyWindows(windowsAgent.disconnect()),
    status: () => windowsAgent.status(),
    submit: async (action, args) => {
      if (!sessions.isActive(runtimeSession) || emergencyLock.isLocked()) return { ok: false, code: "EMERGENCY_LOCKED", message: "Windows actions are disabled by the ORACLE emergency lock." };
      return notifyWindows(await windowsAgent.submit(action, args));
    },
    listApprovals: async () => windowsAgent.listApprovals(),
    approve: async id => {
      if (!sessions.isActive(runtimeSession) || emergencyLock.isLocked()) return { ok: false, code: "EMERGENCY_LOCKED", message: "Windows approvals are disabled by the ORACLE emergency lock." };
      return notifyWindows(await windowsAgent.approve(id));
    },
    deny: async id => notifyWindows(await windowsAgent.deny(id)),
    listCapabilities: async () => windowsAgent.listCapabilities(),
    revokeScope: async scope => notifyWindows(await windowsAgent.revokeScope(scope)),
    restoreScope: async scope => notifyWindows(await windowsAgent.restoreScope(scope))
  }),
  getIdentityProfile() { return getIdentityProfile(this.getMode()); },
  getMode() {
    try { return localStorage.getItem("oracle_mode") === "ULTRON" ? "ULTRON" : "ORACLE"; }
    catch { return "ORACLE"; }
  },
  memory: Object.freeze({
    get: (key, fallback = null) => memory.get(key, fallback),
    set: (key, value) => memory.set(key, value),
    remove: key => memory.remove(key),
    facts: options => personalMemory.listFacts(options),
    addFact: input => personalMemory.addFact(input),
    updateFact: (id, patch) => personalMemory.updateFact(id, patch),
    deleteFact: id => personalMemory.deleteFact(id),
    preferences: () => personalMemory.getPreferences(),
    setPreferences: patch => personalMemory.updatePreferences(patch),
    projects: options => personalMemory.listProjects(options),
    upsertProject: input => personalMemory.upsertProject(input),
    deleteProject: id => personalMemory.deleteProject(id),
    recordSignal: signal => personalMemory.recordInteractionSignal(signal),
    suggestPreferences: () => personalMemory.suggestAdaptivePreferences(),
    exportPersonal: () => personalMemory.exportBundle(),
    importPersonal: (bundle, options) => personalMemory.importBundle(bundle, options),
    clearPersonal: options => personalMemory.clearAll(options)
  }),
  conversation: Object.freeze({
    list: () => conversation.list(),
    append: (role, content) => conversation.append(role, content),
    clear: () => {
      conversationContext.clear();
      return conversation.clear();
    }
  }),
  conversationContext,
  listTools: () => tools.list(),
  // Public page callers cannot self-assert approval; ask-first tools must go through the task approval flow.
  runTool: async (name, input) => {
    if (!sessions.isActive(runtimeSession)) throw new Error("Runtime session revoked by the emergency lock.");
    return await tools.invoke(name, input);
  },
  emergencyLock: () => {
    const result = emergencyLock.engage();
    autonomyPolicy.blockAllSensors();
    windowsAgent.disconnect();
    return notifyWindows(result);
  },
  isEmergencyLocked: () => emergencyLock.isLocked(),
  security: Object.freeze({
    permissions: Object.freeze({
      get: action => permissions.getPermission(action),
      set: (action, level, options) => permissions.setPermission(action, level, options),
      decisions: () => permissions.getDecisions(),
      clearAll: options => permissions.clearAll(options),
      list: () => permissions.list()
    }),
    autonomy: Object.freeze({
      getProfile: () => autonomyPolicy.getProfile(),
      setProfile: profile => {
        const res = autonomyPolicy.setProfile(profile);
        if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("oracle:policy-update"));
        return res;
      },
      listStanding: () => autonomyPolicy.listStandingPermissions(),
      grantStanding: (action, meta) => autonomyPolicy.grantStandingPermission(action, meta),
      revokeStanding: action => autonomyPolicy.revokeStandingPermission(action),
      issueFreshConfirmation: opts => autonomyPolicy.issueFreshConfirmation(opts),
      evaluate: opts => autonomyPolicy.evaluateAction(opts)
    }),
    sensors: Object.freeze({
      permissions: () => autonomyPolicy.getSensorPermissions(),
      indicators: () => autonomyPolicy.getSensorIndicators(),
      setPermission: (sensor, mode) => {
        const res = autonomyPolicy.setSensorPermission(sensor, mode);
        if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("oracle:policy-update"));
        return res;
      },
      setActive: (sensor, active) => {
        const res = autonomyPolicy.setSensorActive(sensor, active);
        if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("oracle:policy-update"));
        return res;
      }
    }),
    audit: Object.freeze({ list: () => auditLog.list(), clear: () => auditLog.clear() })
  }),
  capabilities: () => detectCapabilities(),
  diagnostics: () => runDiagnostics(),
  offlineMatrix: () => buildOfflineCapabilityMatrix({
    diagnostics: runDiagnostics(),
    isOnline: offlineGate.isOnline(),
    providerConfigured: ai.status().configured,
    windowsConnected: windowsAgent.status().connected
  }),
  routeQuery: input => classifyRequestRoute(input, {
    isOnline: offlineGate.isOnline(),
    providerConfigured: ai.status().configured,
    windowsConnected: windowsAgent.status().connected
  }),
  scheduler: resourceScheduler,
  proactive: proactiveScheduler,
  ai: Object.freeze({
    ask: (input, options = {}) => {
      if (!sessions.isActive(runtimeSession)) {
        return Promise.resolve({ ok: false, code: "session-revoked", text: "This runtime session has been revoked by the emergency lock." });
      }
      const activePrefs = personalMemory.getPreferences();
      const mergedOptions = {
        ...options,
        language: options.language || (activePrefs.language !== "auto" ? activePrefs.language : "en"),
        preferences: { ...activePrefs, ...(options.preferences || {}) }
      };
      return ai.ask(input, mergedOptions);
    },
    status: () => ai.status(),
    providers: Object.freeze({ list: () => providerRouter.list(), selected: () => providerRouter.selected(), select: id => { const result = providerRouter.select(id); updateProviderStatus(); return result; } })
  }),
  deviceProfile: () => createDeviceProfile(),
  memoryContext: Object.freeze({
    enable: () => memoryContext.enable(),
    disable: () => memoryContext.disable(),
    isEnabled: () => memoryContext.isEnabled(),
    retrieve: query => memoryContext.retrieve(query)
  }),
  agents: Object.freeze({
    createPlan: steps => agents.createPlan(steps),
    execute: (plan, options) => agents.execute(plan, options)
  }),
  tasks: Object.freeze({
    start: (plan, options) => taskManager.start(plan, options),
    approve: id => taskManager.approve(id),
    deny: id => taskManager.deny(id),
    approveStep: (id, stepId, approved) => taskManager.approveStep(id, stepId, approved),
    pause: id => taskManager.pause(id),
    resume: id => taskManager.resume(id),
    cancel: id => taskManager.cancel(id),
    get: id => taskManager.get(id),
    list: () => taskManager.list(),
    wait: id => taskManager.wait(id),
    history: () => taskJournal.list(),
    historyHealth: () => taskJournal.health(),
    recoveryReport: () => buildRecoveryReport({ journal: taskJournal, activeTasks: taskManager.list() }),
    acknowledgeInterrupted: ids => acknowledgeInterruptedTasks({ journal: taskJournal, ids }),
    clearHistory: () => taskJournal.clear()
  })
});

function applyServiceWorkerNetworkMode(offline) {
  if (!("serviceWorker" in navigator)) return;
  networkModeRevision=Math.max(networkModeRevision+1,Date.now()*1000);
  const message={type:"ORACLE_NETWORK_MODE",offline:!!offline,onlineUntil:offline?0:Date.now()+offlineGate.remainingMs(),revision:networkModeRevision};
  const controller=navigator.serviceWorker.controller;
  if(controller) controller.postMessage(message);
  else navigator.serviceWorker.ready.then(registration=>registration.active?.postMessage(message)).catch(()=>{});
}
async function connectSameOriginAI({ renderConsent = true } = {}) {
  if (typeof fetch !== "function") { ai.clearProvider(); updateProviderStatus(); return false; }
  try {
    const health = await fetch("/api/health", { headers: { accept: "application/json" } });
    if (!health.ok || !(await health.json()).aiConfigured) { ai.clearProvider(); updateProviderStatus(); return false; }
    const response = await fetch("/api/providers", { headers: { accept: "application/json" } });
    if (!response.ok) { ai.clearProvider(); updateProviderStatus(); return false; }
    const data = await response.json();
    const rawConfigured = Array.isArray(data.providers) ? data.providers : [];
    const configured = offlineGate.isOnline()
      ? rawConfigured
      : rawConfigured.filter(provider => provider?.id === "ollama");
    for (const provider of configured) {
      if (!provider || typeof provider.id !== "string") continue;
      const isLocalOllama = provider.id === "ollama";
      const enabled = isLocalOllama || providerConsent.has(provider.id, provider.model);
      providerRouter.register(provider.id, async request => {
        const result = await fetch("/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify({
            provider: provider.id, task: request.task,
            mode: request.mode || "ORACLE", language: request.language || "en",
            preferences: request.preferences || {},
            messages: request.messages || [{ role: "user", content: request.input }]
          }),
          signal: request.signal
        });
        if (!result.ok) throw new Error("AI provider request failed");
        return result.json();
      }, { enabled, consented: enabled, tasks: provider.tasks || ["general"], label: provider.id + " · " + provider.model });
    }
    providerRouter.configureRouting(data.routing || {});
    if (renderConsent) renderProviderConsentControls(configured);
    const selected = providerRouter.selected();
    if (selected && !providerRouter.list().some(item => item.id === selected && item.enabled)) providerRouter.select(null);
    refreshProviderSelector();
    if (!providerRouter.list().some(item => item.enabled && item.consented)) {
      ai.clearProvider();
      updateProviderStatus();
      return false;
    }
    const providerSelect = document.querySelector('[aria-label="Choose AI provider"]');
    if (providerSelect) {
      const selected = providerRouter.selected() || "";
      providerSelect.replaceChildren(new Option("AUTO · ROUTE BY TASK", ""));
      providerRouter.list().filter(item => item.enabled).forEach(item => providerSelect.add(new Option(item.label, item.id)));
      providerSelect.value = selected;
    }
    ai.setProvider("multi-provider-router", async request => {
      const latest = [...request.messages].reverse().find(message => message.role === "user")?.content || "";
      const routed = await providerRouter.ask(latest, {
        task: "auto", language: request.language, preferences: request.preferences,
        mode: request.mode, messages: request.messages, signal: request.signal
      });
      if (!routed.ok) throw new Error(routed.code);
      return routed.text;
    });
    updateProviderStatus();
    return true;
  } catch {
    ai.clearProvider();
    updateProviderStatus();
    return false;
  }
}

function refreshProviderSelector() {
  const select = document.querySelector('[aria-label="Choose AI provider"]');
  if (!select) return;
  const selected = providerRouter.selected() || "";
  select.replaceChildren(new Option("AUTO · ROUTE BY TASK", ""));
  providerRouter.list().filter(item => item.enabled && item.consented).forEach(item => select.add(new Option(item.label, item.id)));
  select.value = selected;
}

function renderProviderConsentControls(providers) {
  const list = document.querySelector("[data-provider-consent-list]");
  if (!list) return;
  list.replaceChildren();
  if (!providers.length) {
    const empty = document.createElement("p");
    empty.className = "telemetry-note";
    empty.textContent = "No AI providers are configured on this server.";
    list.appendChild(empty);
    return;
  }
  for (const provider of providers) {
    if (!provider || typeof provider.id !== "string" || typeof provider.model !== "string") continue;
    const label = document.createElement("label");
    label.className = "telemetry-note";
    const isLocalOllama = provider.id === "ollama";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = isLocalOllama || providerConsent.has(provider.id, provider.model);
    if (isLocalOllama) checkbox.disabled = true;
    checkbox.setAttribute("aria-label", "Enable " + provider.id + " provider");
    const description = document.createElement("span");
    description.textContent = isLocalOllama
      ? provider.id + " · " + provider.model + " (Local offline · always on)"
      : "Enable " + provider.id + " · " + provider.model + " (may incur charges)";
    checkbox.addEventListener("change", async () => {
      checkbox.disabled = true;
      providerConsent.set(provider.id, provider.model, checkbox.checked);
      try { await connectSameOriginAI({ renderConsent: false }); }
      finally { checkbox.disabled = false; }
    });
    label.append(checkbox, description);
    list.appendChild(label);
  }
  const notice = document.createElement("p");
  notice.className = "telemetry-note";
  notice.textContent = "When enabled, chat messages may be sent to that provider. Usage may cost money. Uncheck to revoke this browser's consent.";
  list.appendChild(notice);
}
function updateProviderStatus() {
  const node = document.querySelector("[data-ai-provider-status]");
  if (!node) return;
  const selected = providerRouter.selected();
  const configured = providerRouter.list();
  const enabled = configured.some(item => item.enabled && item.consented);
  node.textContent = ai.status().configured ? "AI ROUTER · " + (selected || "AUTO TASK ROUTING").toUpperCase()
    : configured.length && !enabled ? "AI ROUTER · PROVIDER CONSENT REQUIRED" : "AI ROUTER · NOT CONFIGURED";
}

function mountRuntimeControls(panel) {
  if (panel.querySelector("[data-runtime-controls]")) return;
  const controls = document.createElement("div");
  controls.dataset.runtimeControls = "true";
  controls.className = "telemetry-controls";
  const provider = document.createElement("p");
  const device = document.createElement("p");
  device.className = "telemetry-note";
  const profile = runtime.deviceProfile();
  device.textContent = "DEVICE PROFILE · " + profile.platform.toUpperCase() + " / " + profile.formFactor.toUpperCase() + " · " + profile.roles.join(", ").toUpperCase();
  const deviceHeading = document.createElement("h4");
  deviceHeading.textContent = "DEVICE ECOSYSTEM";
  const localDeviceStatus = document.createElement("p");
  localDeviceStatus.className = "telemetry-note";
  localDeviceStatus.dataset.deviceLocalStatus = "true";
  localDeviceStatus.textContent = "THIS DEVICE · ACTIVE LOCAL SESSION";
  const remoteDeviceStatus = document.createElement("p");
  remoteDeviceStatus.className = "telemetry-note";
  remoteDeviceStatus.dataset.deviceRemoteStatus = "true";
  remoteDeviceStatus.textContent = "REMOTE DEVICES · NOT PAIRED";
  const devicePairingNote = document.createElement("p");
  devicePairingNote.className = "telemetry-note";
  devicePairingNote.textContent = "PAIRING & SYNC · NOT ENABLED IN THIS RELEASE. No phone, pocket device, glasses or pen is connected.";
  provider.className = "telemetry-note";
  provider.dataset.aiProviderStatus = "true";
  provider.textContent = "AI GATEWAY · CHECKING";
  const providerSelect = document.createElement("select");
  providerSelect.className = "telemetry-action";
  providerSelect.setAttribute("aria-label", "Choose AI provider");
  providerSelect.add(new Option("AUTO · ROUTE BY TASK", ""));
  providerSelect.addEventListener("change", () => { try { providerRouter.select(providerSelect.value || null); updateProviderStatus(); } catch { providerSelect.value = ""; } });
  const memoryButton = document.createElement("button");
  memoryButton.type = "button";
  memoryButton.className = "telemetry-action";
  memoryButton.dataset.localContextBtn = "true";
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
  diagnosticsButton.dataset.diagnosticsBtn = "true";
  diagnosticsButton.textContent = "RUN DIAGNOSTICS";
  diagnosticsButton.addEventListener("click", () => {
    const output = document.createElement("pre");
    output.className = "telemetry-diagnostics";
    const diagText = Object.entries(runDiagnostics()).map(([key, value]) => key + ": " + value).join("\n");
    const matrix = runtime.offlineMatrix();
    output.textContent = diagText + "\n\nOFFLINE CAPABILITY MATRIX\n" + formatCapabilityMatrixText(matrix);
    const host = diagnosticsButton.parentElement || controls;
    const old = host.querySelector("pre");
    if (old) old.replaceWith(output); else host.appendChild(output);
  });
  const consentHeading = document.createElement("h4");
  consentHeading.textContent = "AI PROVIDER CONSENT";
  const consentHint = document.createElement("p");
  consentHint.className = "telemetry-note";
  consentHint.textContent = "Provider calls are disabled until you explicitly enable one."; 
  const consentList = document.createElement("div");
  consentList.dataset.providerConsentList = "true";
  controls.append(provider, providerSelect, consentHeading, consentHint, consentList, deviceHeading, device, localDeviceStatus, remoteDeviceStatus, devicePairingNote, memoryButton, diagnosticsButton);
  panel.appendChild(controls);
}

function mountTelemetry() {
  if (!globalThis.document || document.getElementById("ultron-telemetry")) return;
  const panel = document.createElement("section");
  panel.id = "ultron-telemetry";
  panel.className = "telemetry";
  panel.setAttribute("aria-label", "Assistant system status");
  panel.innerHTML = '<div class="telemetry-head"><span>LIVE SYSTEMS</span><span class="telemetry-live" data-network-indicator aria-live="polite"><i></i> OFFLINE · NETWORK BLOCKED</span></div><div class="telemetry-grid"><div class="telemetry-card"><small>IDENTITY</small><strong data-telemetry="mode">ORACLE</strong></div><div class="telemetry-card"><small>RUNTIME</small><strong>v0.8.0</strong></div><div class="telemetry-card"><small>DEVICE APIs</small><strong data-telemetry="apis">SCANNING</strong></div><div class="telemetry-card"><small>MEMORY</small><strong>LOCAL</strong></div></div>';
  const chips = document.getElementById("chips");
  if (chips?.parentNode) chips.parentNode.insertBefore(panel, chips);
  const mode = panel.querySelector('[data-telemetry="mode"]');
  const apis = panel.querySelector('[data-telemetry="apis"]');
  const update = () => {
    if (mode) mode.textContent = runtime.getMode();
    const network = panel.querySelector("[data-network-indicator]");
    if (network) {
      const online = runtime.isOnline();
      network.textContent = online ? "ONLINE · TEMPORARY ACCESS" : "OFFLINE · NETWORK BLOCKED";
      network.classList.toggle("is-online", online);
    }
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
  mountMemoryDashboard({ personalMemory });
  mountRuntimeControls(panel);
  mountWindowsAgentPanel(runtime, panel);
  mountApprovalCenter(runtime, panel);
  mountPwaUpdateBanner(document.querySelector("main") || panel);
  connectSameOriginAI().then(() => {
    const selector = panel.querySelector('[aria-label="Choose AI provider"]');
    if (selector) {
      const selected = providerRouter.selected() || "";
      selector.replaceChildren(new Option("AUTO · ROUTE BY TASK", ""));
      providerRouter.list().filter(item => item.enabled).forEach(item => selector.add(new Option(item.label, item.id)));
      selector.value = selected;
    }
    updateProviderStatus();
  });
  window.addEventListener("oracle:network-mode", update);
}

export function publishRuntimeBeforePanels(targetWindow, targetDocument, mountPanels = mountTelemetry) {
  Object.defineProperty(targetWindow, "ULTRON", { value: runtime, configurable: false, writable: false });
  targetWindow.dispatchEvent(new targetWindow.CustomEvent("ultron:ready", { detail: { version: runtime.version } }));
  const mountSafely = () => {
    try { mountPanels(); }
    catch {
      targetWindow.dispatchEvent(new targetWindow.CustomEvent("ultron:mount-error", {
        detail: { message: "Optional runtime panels could not mount." }
      }));
    }
  };
  if (targetDocument.readyState === "loading") targetDocument.addEventListener("DOMContentLoaded", mountSafely, { once: true });
  else mountSafely();
}

if (typeof window !== "undefined") {
  publishRuntimeBeforePanels(window, document);
  applyServiceWorkerNetworkMode(true);
}

export { runtime, connectSameOriginAI };
