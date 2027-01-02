import { mountEmergencyLockControl } from "./emergency-lock-control.js";
import { mountStudyHubPanel } from "./study-hub-panel.js";
import { mountLivingIntelligenceCore } from "./shell/intelligence-core.js";
import { createNavigationRail } from "./shell/nav-rail.js";
import { mountRealStatusLayer } from "./shell/status-layer.js";
import { mountAdaptiveContextController } from "./shell/context-detector.js";
import { mountNeuralUniverse } from "./shell/neural-universe.js";
import { mountTaskDashboard } from "./shell/task-dashboard.js";
import { mountHomeExperience } from "./shell/home-experience.js";
import { mountEncryptedBackupPanel } from "./encrypted-backup-panel.js";
import { renderErrorGuidanceCard } from "./error-guidance.js";

const $ = id => document.getElementById(id);
document.documentElement.classList.add("dashboard-ready");

function makeButton(label, cls, action) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = cls;
  b.textContent = label;
  b.addEventListener("click", action);
  return b;
}

const backdrop = document.createElement("div");
backdrop.id = "drawerBackdrop";

const drawer = document.createElement("aside");
drawer.id = "dashboardDrawer";
drawer.setAttribute("aria-label", "ORACLE workspace panels");
drawer.setAttribute("aria-hidden", "true");
drawer.inert = true;
drawer.innerHTML =
  '<div class="drawer-head">' +
    '<span class="drawer-title">ULTRON PANELS</span>' +
    '<div class="drawer-head-actions">' +
      '<button class="drawer-dock-btn" id="dockWorkspaceBtn" type="button" aria-pressed="false">DOCK</button>' +
      '<button class="drawer-close" type="button" aria-label="Close panel">✕</button>' +
    '</div>' +
  '</div>' +
  '<div class="drawer-tabs" role="tablist" aria-label="Workspace sections">' +
    '<button class="drawer-tab" id="workspace-tab-systems" role="tab" data-tab="systems" aria-controls="workspace-panel-systems" aria-selected="true" tabindex="0">Live Systems</button>' +
    '<button class="drawer-tab" id="workspace-tab-study" role="tab" data-tab="study" aria-controls="workspace-panel-study" aria-selected="false" tabindex="-1">Study Hub</button>' +
    '<button class="drawer-tab" id="workspace-tab-memory" role="tab" data-tab="memory" aria-controls="workspace-panel-memory" aria-selected="false" tabindex="-1">Memory</button>' +
    '<button class="drawer-tab" id="workspace-tab-universe" role="tab" data-tab="universe" aria-controls="workspace-panel-universe" aria-selected="false" tabindex="-1">Universe</button>' +
    '<button class="drawer-tab" id="workspace-tab-tasks" role="tab" data-tab="tasks" aria-controls="workspace-panel-tasks" aria-selected="false" tabindex="-1">Tasks</button>' +
    '<button class="drawer-tab" id="workspace-tab-settings" role="tab" data-tab="settings" aria-controls="workspace-panel-settings" aria-selected="false" tabindex="-1">Settings</button>' +
    '<button class="drawer-tab" id="workspace-tab-diagnostics" role="tab" data-tab="diagnostics" aria-controls="workspace-panel-diagnostics" aria-selected="false" tabindex="-1">Diagnostics</button>' +
    '<button class="drawer-tab" id="workspace-tab-privacy" role="tab" data-tab="privacy" aria-controls="workspace-panel-privacy" aria-selected="false" tabindex="-1">Privacy</button>' +
  '</div>' +
  '<section class="drawer-section active" id="workspace-panel-systems" role="tabpanel" aria-labelledby="workspace-tab-systems" data-section="systems"><div class="drawer-card"><h3>LIVE SYSTEMS</h3><p>Local device, AI provider consent, Windows helper and approval centre. No external AI runs without opt-in.</p><div id="oracleLiveSnapshot"></div><div id="systemsMount"></div></div></section>' +
  '<section class="drawer-section" id="workspace-panel-study" role="tabpanel" aria-labelledby="workspace-tab-study" data-section="study" hidden><div class="drawer-card"><h3>STUDY HUB</h3><p>Local study workspace: tasks, focus timer, flashcards, notes, lessons, timetable and PDF reader.</p><div id="studyMount"></div></div></section>' +
  '<section class="drawer-section" id="workspace-panel-memory" role="tabpanel" aria-labelledby="workspace-tab-memory" data-section="memory" hidden><div class="drawer-card"><h3>LOCAL MEMORY</h3><p>Your notes, tasks, timetable, lessons and study progress stay on this device.</p><div id="memoryLiveCards"></div><div id="memoryMount" class="panel-action-cluster"></div><h4>ENCRYPTED BACKUP (OPTIONAL)</h4><div id="encryptedBackupMount" class="panel-action-row"></div><div class="panel-action-row"><button class="drawer-action" data-command="back up my data">Back up data</button><button class="drawer-action" data-command="restore backup">Restore backup</button></div></div></section>' +
  '<section class="drawer-section" id="workspace-panel-universe" role="tabpanel" aria-labelledby="workspace-tab-universe" data-section="universe" hidden><div class="drawer-card"><h3>NEURAL UNIVERSE</h3><p>Real connections across your local notes, tasks, exams, lessons and saved documents.</p><div id="universeMount"></div></div></section>' +
  '<section class="drawer-section" id="workspace-panel-tasks" role="tabpanel" aria-labelledby="workspace-tab-tasks" data-section="tasks" hidden><div class="drawer-card"><h3>TASK OPERATIONS &amp; JOURNAL</h3><p>Manage running, paused, waiting-approval, and recorded local tasks.</p><div id="tasksMount"></div></div></section>' +
  '<section class="drawer-section" id="workspace-panel-settings" role="tabpanel" aria-labelledby="workspace-tab-settings" data-section="settings" hidden><div class="drawer-card"><h3>DISPLAY &amp; NETWORK</h3><p>Reply style, display preferences and temporary network access. Voice controls live in the main VOICE panel.</p><div id="settingsMount"></div><div class="panel-action-row"><button class="drawer-action" data-command="keep screen on">Keep screen on</button><button class="drawer-action" data-command="allow screen off">Allow screen off</button></div></div></section>' +
  '<section class="drawer-section" id="workspace-panel-diagnostics" role="tabpanel" aria-labelledby="workspace-tab-diagnostics" data-section="diagnostics" hidden><div class="drawer-card"><h3>DIAGNOSTICS</h3><p>Live capability matrix and read-only browser health inspection.</p><div id="diagnosticsLiveCards"></div><div id="diagnosticsMount"></div></div></section>' +
  '<section class="drawer-section" id="workspace-panel-privacy" role="tabpanel" aria-labelledby="workspace-tab-privacy" data-section="privacy" hidden><div class="drawer-card"><h3>PRIVACY &amp; PERMISSIONS</h3><p>Study data stays in this browser on this device. No cloud sync is enabled.</p><div id="privacyMount"></div><button class="drawer-action" data-command="enable notifications">Request notification permission</button></div></section>';

document.body.append(backdrop, drawer);

const toggle = makeButton("PANELS", "dashboard-toggle", () => setOpen(!(drawer.classList.contains("open") || isDocked())));
toggle.id = "dashboardToggle";
toggle.setAttribute("aria-expanded", "false");
$("modeToggle").insertAdjacentElement("beforebegin", toggle);

const livingCore = mountLivingIntelligenceCore({ documentRef: document, windowRef: window });
const statusLayer = mountRealStatusLayer({ documentRef: document, runtimeProvider: () => window.ULTRON });
let workspaceRail = null;
let neuralUniverse = null;
let taskDashboard = null;
let contextController = null;
const chatPane = document.querySelector("main.chat-pane");
if (chatPane && !document.getElementById("oracleWorkspaceFrame")) {
  const frame = document.createElement("div");
  frame.id = "oracleWorkspaceFrame";
  frame.className = "oracle-workspace-frame";
  chatPane.parentNode.insertBefore(frame, chatPane);
  workspaceRail = createNavigationRail({
    documentRef: document,
    onSelect: id => {
      if (id === "home") {
        setOpen(false);
        contextController?.update({ tab: "home", markInteraction: true });
        return;
      }
      const resolvedId = id === "projects" ? "universe" : id;
      const targetTab = tabs.find(item => item.dataset.tab === resolvedId);
      if (targetTab) {
        selectTab(targetTab);
        if (!drawer.classList.contains("open") && !isDocked()) setOpen(true);
      }
    }
  });
  if (workspaceRail) frame.append(workspaceRail.element);
  frame.append(chatPane);
  contextController = mountAdaptiveContextController({
    documentRef: document,
    host: chatPane,
    statusLayer,
    livingCore,
    onOpenWorkspace: id => {
      const resolvedId = id === "projects" ? "universe" : id;
      const targetTab = tabs.find(item => item.dataset.tab === resolvedId);
      if (targetTab) {
        selectTab(targetTab);
        if (!drawer.classList.contains("open") && !isDocked()) setOpen(true);
      }
    },
    onRunCommand: value => command(value)
  });
  try {
    mountHomeExperience({
      documentRef: document,
      windowRef: window,
      frame,
      chatPane,
      onRunCommand: value => command(value),
      onOpenPanel: () => {
        const target = tabs.find(item => item.dataset.tab === "systems");
        if (target) selectTab(target);
        if (!drawer.classList.contains("open") && !isDocked()) setOpen(true);
      }
    });
  } catch (error) {
    window.dispatchEvent(new CustomEvent("oracle:mount-error", { detail: { message: "Home overview could not mount: " + String(error?.message || error) } }));
  }
}

const DOCK_MIN_WIDTH = 900;
const DOCK_STORAGE_KEY = "oracle_panel_docked";

function canDockHere() {
  return window.innerWidth >= DOCK_MIN_WIDTH;
}

function isDocked() {
  return document.body.classList.contains("workspace-docked") && canDockHere();
}

function syncDockButton() {
  const dockBtn = $("dockWorkspaceBtn");
  if (!dockBtn) return;
  const supported = canDockHere();
  const docked = isDocked();
  dockBtn.disabled = !supported;
  dockBtn.setAttribute("aria-pressed", String(docked));
  dockBtn.textContent = docked ? "UNDOCK" : "DOCK";
  dockBtn.title = supported
    ? (docked ? "Switch panel to floating drawer" : "Pin panel side-by-side with chat")
    : "Widen window (≥900px) to dock panel";
}

function syncDrawerState(focusMode = null) {
  const docked = isDocked();
  const open = drawer.classList.contains("open");
  const visible = open || docked;
  backdrop.classList.toggle("open", open && !docked);
  drawer.setAttribute("aria-hidden", String(!visible));
  drawer.inert = !visible;
  toggle.setAttribute("aria-expanded", String(visible));
  syncDockButton();
  if (focusMode === "open" && !docked) drawer.querySelector(".drawer-close")?.focus();
  else if (focusMode === "close" && !visible) toggle.focus();
}

function setOpen(open) {
  const wasVisible = drawer.classList.contains("open") || isDocked();
  if (!open && isDocked()) {
    document.body.classList.remove("workspace-docked");
    try { localStorage.setItem(DOCK_STORAGE_KEY, "0"); } catch {}
  }
  drawer.classList.toggle("open", open);
  if (!open && !isDocked()) workspaceRail?.setActive?.("home");
  syncDrawerState(open ? "open" : wasVisible ? "close" : null);
}

try {
  if (localStorage.getItem(DOCK_STORAGE_KEY) === "1" && canDockHere()) {
    document.body.classList.add("workspace-docked");
  }
} catch {}

window.addEventListener("resize", () => syncDrawerState());

window.addEventListener("oracle:home-view", () => {
  if (!drawer.classList.contains("open") && !isDocked()) {
    workspaceRail?.setActive?.("home");
  }
});

$("dockWorkspaceBtn")?.addEventListener("click", () => {
  if (!canDockHere()) return;
  const next = !document.body.classList.contains("workspace-docked");
  document.body.classList.toggle("workspace-docked", next);
  try { localStorage.setItem(DOCK_STORAGE_KEY, next ? "1" : "0"); } catch {}
  // Keep panel visible as a floating drawer when undocking instead of slamming it shut.
  if (!next) drawer.classList.add("open");
  else drawer.classList.remove("open");
  syncDrawerState();
});

window.addEventListener("resize", () => syncDrawerState());

drawer.querySelector(".drawer-close").addEventListener("click", () => setOpen(false));
backdrop.addEventListener("click", () => setOpen(false));
document.addEventListener("keydown", e => {
  if (!drawer.classList.contains("open") || isDocked()) return;
  if (e.key === "Escape") { setOpen(false); return; }
  if (e.key === "Tab") {
    const items = [...drawer.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
      .filter(node => node.getClientRects().length);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

const tabs = [...drawer.querySelectorAll("[data-tab]")];
function selectTab(tab) {
  for (const t of tabs) {
    const selected = t === tab;
    t.setAttribute("aria-selected", String(selected));
    t.setAttribute("tabindex", selected ? "0" : "-1");
  }
  workspaceRail?.setActive?.(tab.dataset.tab || "home");
  if (tab.dataset.tab === "universe") void neuralUniverse?.refresh?.();
  contextController?.update({
    tab: tab.dataset.tab || "home",
    helperConnected: Boolean(window.ULTRON?.windows?.status?.()?.connected),
    mode: document.documentElement.dataset.assistantMode || "oracle",
    markInteraction: true
  });
  drawer.querySelectorAll("[data-section]").forEach(sec => {
    const active = sec.dataset.section === tab.dataset.tab;
    sec.classList.toggle("active", active);
    sec.hidden = !active;
  });
}
tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", e => {
    let target = null;
    if (e.key === "ArrowRight") target = tabs[(index + 1) % tabs.length];
    else if (e.key === "ArrowLeft") target = tabs[(index - 1 + tabs.length) % tabs.length];
    else if (e.key === "Home") target = tabs[0];
    else if (e.key === "End") target = tabs[tabs.length - 1];
    if (target) { e.preventDefault(); selectTab(target); target.focus(); }
  });
});

function mountExisting() {
  const telemetry = $("ultron-telemetry");
  if (telemetry && !$("systemsMount").contains(telemetry)) $("systemsMount").append(telemetry);
  const memoryToggle = document.querySelector("[data-memory-toggle]");
  const memory = document.querySelector(".memory-dashboard");
  if (memoryToggle && !$("memoryMount").contains(memoryToggle)) {
    if (memory && $("memoryMount").contains(memory)) $("memoryMount").insertBefore(memoryToggle, memory);
    else $("memoryMount").append(memoryToggle);
  }
  if (memory && !$("memoryMount").contains(memory)) $("memoryMount").append(memory);
  const controls = telemetry?.querySelector("[data-runtime-controls]");
  if (controls) {
    const diagnostics = controls.querySelector("[data-diagnostics-btn]");
    if (diagnostics && !$("diagnosticsMount").contains(diagnostics)) {
      const diagOut = controls.querySelector(".telemetry-diagnostics");
      $("diagnosticsMount").append(diagnostics);
      if (diagOut) $("diagnosticsMount").append(diagOut);
    }
    const provider = controls.querySelector("[data-ai-provider-status]");
    if (provider && !$("systemsMount").contains(provider)) $("systemsMount").append(provider);
    const contextBtn = controls.querySelector("[data-local-context-btn]");
    if (contextBtn && !$("memoryMount").contains(contextBtn)) $("memoryMount").append(contextBtn);
  }
  const clearChat = $("ultron-history-clear");
  if (clearChat && !$("memoryMount").contains(clearChat)) $("memoryMount").append(clearChat);
}

let lastSnapshotSignature = "";
function renderLiveSnapshot() {
  const host = $("oracleLiveSnapshot");
  if (!host) return;
  let tasks = [];
  let events = [];
  let notes = [];
  try {
    const raw = JSON.parse(localStorage.getItem("oracle") || "{}");
    if (Array.isArray(raw.tasks)) tasks = raw.tasks;
    if (Array.isArray(raw.events)) events = raw.events;
    if (Array.isArray(raw.notes)) notes = raw.notes;
  } catch {}
  const facts = window.ULTRON?.memory?.facts?.() || [];
  const projects = window.ULTRON?.memory?.projects?.() || [];
  const sig = JSON.stringify({ t: tasks.slice(0, 3), e: events.slice(0, 2), n: notes.length, f: facts.length, p: projects.length });
  if (sig === lastSnapshotSignature && host.children.length > 0) return;
  lastSnapshotSignature = sig;

  host.innerHTML = "";
  const upcomingCard = document.createElement("div");
  upcomingCard.className = "oracle-live-card";
  upcomingCard.innerHTML = `<div class="oracle-live-head"><span>Upcoming &amp; Tasks</span><span class="oracle-live-meta">${tasks.length} tasks · ${events.length} reminders</span></div>`;
  const list = document.createElement("div");
  list.className = "oracle-live-list";
  const items = [
    ...events.slice(0, 2).map(e => ({ label: String(e?.msg || "Reminder"), meta: e?.at ? new Date(e.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Scheduled" })),
    ...tasks.slice(0, 3).map(t => ({ label: String(t), meta: "Task" }))
  ];
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "oracle-live-item";
    empty.innerHTML = `<span>No pending tasks or reminders</span><span class="oracle-live-meta">Clear</span>`;
    list.append(empty);
  } else {
    for (const item of items.slice(0, 4)) {
      const row = document.createElement("div");
      row.className = "oracle-live-item";
      const label = document.createElement("span");
      label.textContent = item.label.slice(0, 48);
      const meta = document.createElement("span");
      meta.className = "oracle-live-meta";
      meta.textContent = item.meta;
      row.append(label, meta);
      list.append(row);
    }
  }
  upcomingCard.append(list);

  const knowledgeCard = document.createElement("div");
  knowledgeCard.className = "oracle-live-card";
  knowledgeCard.innerHTML =
    `<div class="oracle-live-head"><span>Knowledge &amp; Memory</span><span class="oracle-live-meta">Local</span></div>` +
    `<div class="oracle-live-list">` +
      `<div class="oracle-live-item"><span>Saved Notes</span><span class="oracle-live-meta">${notes.length}</span></div>` +
      `<div class="oracle-live-item"><span>Memory Facts &amp; Projects</span><span class="oracle-live-meta">${facts.length} · ${projects.length}</span></div>` +
    `</div>`;
  host.append(upcomingCard, knowledgeCard);
  renderMemoryAndDiagnosticsCards(tasks, notes, facts, projects);
}

function renderMemoryAndDiagnosticsCards(tasks = [], notes = [], facts = [], projects = []) {
  const memHost = $("memoryLiveCards");
  if (memHost) {
    const studyTasks = window.ULTRON?.study?.tasks?.list?.() || [];
    const totalTasks = tasks.length + studyTasks.length;
    const kpiGrid = document.createElement("div");
    kpiGrid.className = "study-stat-grid panel-kpi-grid";
    for (const [label, val] of [
      ["SAVED NOTES", String(notes.length)],
      ["LOCAL TASKS", String(totalTasks)],
      ["MEMORY FACTS", String(facts.length)],
      ["PROJECTS", String(projects.length)]
    ]) {
      const tile = document.createElement("div");
      tile.className = "study-stat";
      const small = document.createElement("small");
      small.textContent = label;
      const strong = document.createElement("strong");
      strong.textContent = val;
      tile.append(small, strong);
      kpiGrid.append(tile);
    }
    const recentCard = document.createElement("div");
    recentCard.className = "oracle-live-card";
    const head = document.createElement("div");
    head.className = "oracle-live-head";
    const headTitle = document.createElement("span");
    headTitle.textContent = "Recent Local Entries";
    const headMeta = document.createElement("span");
    headMeta.className = "oracle-live-meta";
    headMeta.textContent = "On-device only";
    head.append(headTitle, headMeta);
    const list = document.createElement("div");
    list.className = "oracle-live-list";
    const recent = [
      ...notes.slice(-2).map(n => [typeof n === "string" ? n : String(n?.title || n?.body || "Saved note"), "Note"]),
      ...tasks.slice(-2).map(t => [typeof t === "string" ? t : String(t?.title || t?.text || "Task"), "Task"]),
      ...facts.slice(0, 2).map(f => [String(f?.text || f?.key || "Personal fact"), "Fact"])
    ].slice(0, 3);
    if (!recent.length) {
      recent.push(["No notes or personal facts stored yet", "Clean vault"]);
    }
    for (const [txt, tag] of recent) {
      const row = document.createElement("div");
      row.className = "oracle-live-item";
      const l = document.createElement("span");
      l.textContent = txt.slice(0, 46);
      const m = document.createElement("span");
      m.className = "oracle-live-meta";
      m.textContent = tag;
      row.append(l, m);
      list.append(row);
    }
    recentCard.append(head, list);
    memHost.replaceChildren(kpiGrid, recentCard);
  }

  const diagHost = $("diagnosticsLiveCards");
  if (diagHost) {
    const profile = window.ULTRON?.deviceProfile?.() || { platform: "web", formFactor: "desktop" };
    const online = Boolean(window.ULTRON?.isOnline?.());
    const helperOn = Boolean(window.ULTRON?.windows?.status?.()?.connected);
    const toolCount = window.ULTRON?.listTools?.()?.length ?? 0;
    const hasSpeechIn = "SpeechRecognition" in window || "webkitSpeechRecognition" in window;
    const hasSpeechOut = "speechSynthesis" in window;
    const hasSw = "serviceWorker" in navigator;
    const hasIdb = "indexedDB" in window;

    const kpiGrid = document.createElement("div");
    kpiGrid.className = "study-stat-grid panel-kpi-grid";
    for (const [label, val] of [
      ["PLATFORM", `${String(profile.platform).toUpperCase()} · ${String(profile.formFactor).toUpperCase()}`],
      ["NETWORK GATE", online ? "ONLINE (TEMP)" : "OFFLINE LOCKED"],
      ["WINDOWS HELPER", helperOn ? "CONNECTED" : "STANDBY"],
      ["SCOPED TOOLS", `${toolCount} REGISTERED`]
    ]) {
      const tile = document.createElement("div");
      tile.className = "study-stat";
      const small = document.createElement("small");
      small.textContent = label;
      const strong = document.createElement("strong");
      strong.textContent = val;
      tile.append(small, strong);
      kpiGrid.append(tile);
    }

    const matrixCard = document.createElement("div");
    matrixCard.className = "oracle-live-card";
    const mHead = document.createElement("div");
    mHead.className = "oracle-live-head";
    const mTitle = document.createElement("span");
    mTitle.textContent = "Offline & Subsystem Matrix";
    const mMeta = document.createElement("span");
    mMeta.className = "oracle-live-meta";
    mMeta.textContent = "Live check";
    mHead.append(mTitle, mMeta);
    const mList = document.createElement("div");
    mList.className = "oracle-live-list";
    for (const [name, state] of [
      ["PWA Service Worker Shell", hasSw ? "Ready · Cached" : "Unavailable"],
      ["IndexedDB Document & Knowledge Vault", hasIdb ? "Ready · Local" : "Unavailable"],
      ["Voice Recognition (STT)", hasSpeechIn ? "Supported" : "Typed fallback"],
      ["Speech Synthesis (TTS)", hasSpeechOut ? "Ready" : "Unavailable"]
    ]) {
      const row = document.createElement("div");
      row.className = "oracle-live-item";
      const l = document.createElement("span");
      l.textContent = name;
      const m = document.createElement("span");
      m.className = "oracle-live-meta";
      m.textContent = state;
      row.append(l, m);
      mList.append(row);
    }
    matrixCard.append(mHead, mList);
    diagHost.replaceChildren(kpiGrid, matrixCard);
  }
}
new MutationObserver(mountExisting).observe(document.body, { childList: true, subtree: true });
mountExisting();
renderLiveSnapshot();
window.addEventListener("oracle:task-update", renderLiveSnapshot);
window.addEventListener("storage", renderLiveSnapshot);

const prefsKey = "oracle_reply_preferences";
let prefs = { humour: "off", responseLength: "balanced" };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(prefsKey) || "{}") }; } catch {}
const prefWrap = document.createElement("div");
prefWrap.style.cssText = "display:grid;gap:8px;margin-top:10px";
function prefSelect(label, key, options) {
  const l = document.createElement("label");
  l.textContent = label;
  const s = document.createElement("select");
  s.className = "ui-field";
  s.setAttribute("aria-label", label);
  for (const [v, t] of options) {
    const o = document.createElement("option");
    o.value = v; o.textContent = t;
    s.append(o);
  }
  s.value = prefs[key];
  s.addEventListener("change", () => {
    prefs[key] = s.value;
    try { localStorage.setItem(prefsKey, JSON.stringify(prefs)); } catch {}
  });
  l.append(s);
  prefWrap.append(l);
}
prefSelect("Humour level", "humour", [["off", "Off"], ["low", "Low"], ["high", "High"]]);
prefSelect("Reply length", "responseLength", [["short", "Short"], ["balanced", "Balanced"], ["detailed", "Detailed"]]);
$("settingsMount").append(prefWrap);

const networkStatus = document.createElement("p");
networkStatus.setAttribute("aria-live", "polite");
networkStatus.dataset.networkMode = "true";
networkStatus.textContent = "Network: OFFLINE";
$("settingsMount").append(networkStatus);
const goOnline = makeButton("GO ONLINE (15 MINUTES)", "drawer-action", () => command("go online"));
goOnline.title = "Enable temporary network access for 15 minutes.";
const goOffline = makeButton("GO OFFLINE NOW", "drawer-action", () => command("go offline"));
$("settingsMount").append(goOnline, goOffline);

function command(value) {
  const input = $("t"), form = $("f");
  if (!input || !form) return;
  input.value = value;
  form.requestSubmit();
  if (!isDocked()) setOpen(false);
}
drawer.querySelectorAll("[data-command]").forEach(b => b.addEventListener("click", () => command(b.dataset.command)));

function syncIdentityPosture() {
  const mode = (document.documentElement.dataset.assistantMode || "oracle").toUpperCase();
  const ultron = mode === "ULTRON";
  const posture = $("modePosture");
  if (posture) {
    posture.textContent = ultron ? "⚠ ULTRON · OVERRIDE ARMED" : "ORACLE · ADVISORY";
  }
  const input = $("t");
  if (input) {
    input.placeholder = ultron ? "Enter directive or command…" : "Say or type: help";
  }
  const drawerTitle = drawer.querySelector(".drawer-title");
  if (drawerTitle) {
    drawerTitle.textContent = ultron ? "ULTRON COMMAND DECK" : "ORACLE WORKSPACE";
  }
  drawer.setAttribute("aria-label", ultron ? "ULTRON command deck panels" : "ORACLE workspace panels");
  livingCore?.setMode(ultron ? "ultron" : "oracle");
  statusLayer?.refresh();
}
new MutationObserver(syncIdentityPosture).observe(document.documentElement, { attributes: true, attributeFilter: ["data-assistant-mode"] });
syncIdentityPosture();

const micEl = $("mic");
const statusEl = $("status");
function syncCoreFromMic() {
  const hasRunningTask = Boolean(window.ULTRON?.tasks?.list?.().some(t => t.status === "running"));
  if (window.ULTRON?.isEmergencyLocked?.()) {
    livingCore?.setState("locked");
  } else if (hasRunningTask) {
    livingCore?.setState("executing");
  } else {
    livingCore?.setState(micEl?.dataset?.state || "idle");
  }
  statusLayer?.refresh();
}
if (micEl) new MutationObserver(syncCoreFromMic).observe(micEl, { attributes: true, attributeFilter: ["data-state"] });
if (statusEl) new MutationObserver(() => statusLayer?.refresh()).observe(statusEl, { childList: true, characterData: true, subtree: true });
window.addEventListener("oracle:task-update", () => {
  taskDashboard?.render?.();
  syncCoreFromMic();
});
window.addEventListener("oracle:windows-agent-update", () => {
  statusLayer?.refresh();
  contextController?.update({ helperConnected: Boolean(window.ULTRON?.windows?.status?.()?.connected) });
});
window.addEventListener("oracle:policy-update", () => {
  statusLayer?.refresh();
});
$("t")?.addEventListener("input", e => contextController?.update({
  commandText: e.target?.value || "",
  helperConnected: Boolean(window.ULTRON?.windows?.status?.()?.connected),
  mode: document.documentElement.dataset.assistantMode || "oracle",
  markInteraction: true
}));
$("f")?.addEventListener("submit", () => contextController?.update({
  commandText: $("t")?.value || "",
  helperConnected: Boolean(window.ULTRON?.windows?.status?.()?.connected),
  mode: document.documentElement.dataset.assistantMode || "oracle",
  markInteraction: true
}));
if (!window.__oracleIdlePoll) window.__oracleIdlePoll = setInterval(() => {
  contextController?.update({
    helperConnected: Boolean(window.ULTRON?.windows?.status?.()?.connected),
    mode: document.documentElement.dataset.assistantMode || "oracle"
  });
}, 15000);

function syncNetworkBar() {
  const online = !!window.ULTRON?.isOnline?.();
  const mins = Math.max(1, Math.ceil((window.ULTRON?.remainingOnlineMs?.() || 0) / 60000));
  const pill = $("mainNetworkPill");
  if (pill) {
    pill.textContent = online ? `ONLINE · ${mins}M LEFT` : "OFFLINE · BLOCKED";
    pill.classList.toggle("is-online", online);
    pill.classList.toggle("is-offline", !online);
  }
  const qBtn = $("quickNetworkToggle");
  if (qBtn) qBtn.textContent = online ? "Go offline" : "Go online";
  if (networkStatus) {
    networkStatus.textContent = online ? `Network: ONLINE · ${mins} min remaining` : "Network: OFFLINE";
  }
  if (goOnline) goOnline.classList.toggle("drawer-action-primary", !online);
  if (goOffline) goOffline.disabled = !online;
}

$("quickNetworkToggle")?.addEventListener("click", () => {
  command(window.ULTRON?.isOnline?.() ? "go offline" : "go online");
});

$("compactStageToggle")?.addEventListener("click", e => {
  const active = document.documentElement.classList.toggle("hud-compact");
  e.currentTarget.setAttribute("aria-pressed", String(active));
  e.currentTarget.textContent = active ? "Expand HUD" : "Compact HUD";
});

$("voiceOptionsToggle")?.addEventListener("click", e => {
  const expanded = document.documentElement.classList.toggle("voice-expanded");
  e.currentTarget.setAttribute("aria-expanded", String(expanded));
  e.currentTarget.textContent = expanded ? "Voice options ▴" : "Voice options ▾";
});

window.addEventListener("oracle:emergency-lock", () => {
  const banner = $("emergencyBanner");
  if (banner) banner.hidden = false;
  livingCore?.setState("locked");
  statusLayer?.refresh();
});
const showMountNotice = event => {
  const banner = $("mountErrorBanner");
  if (!banner) return;
  const code = event?.detail?.code || "UNKNOWN";
  const card = renderErrorGuidanceCard({ code, message: event?.detail?.message }, {
    documentRef: document,
    onAction: info => {
      if (info.actionCommand) command(info.actionCommand);
      else if (info.actionTab) {
        const target = tabs.find(item => item.dataset.tab === info.actionTab);
        if (target) { selectTab(target); if (!drawer.classList.contains("open") && !isDocked()) setOpen(true); }
      }
    },
    onDismiss: () => { banner.hidden = true; }
  });
  if (card) banner.replaceChildren(card);
  else banner.textContent = String(event?.detail?.message || "Optional workspace panels could not mount.").slice(0, 240);
  banner.hidden = false;
};
window.addEventListener("ultron:mount-error", showMountNotice);
window.addEventListener("oracle:mount-error", showMountNotice);

function mountPrivacy() {
  const node = $("privacyMount");
  if (!node) return;
  node.replaceChildren();
  const notifPerm = "Notification" in window ? Notification.permission : "unsupported";
  const formatPerm = val => String(val || "").replace(/^\w/, c => c.toUpperCase());
  const rows = [
    ["Storage", "Local browser storage"],
    ["Cloud sync", "Disabled"],
    ["Notifications", formatPerm(notifPerm)],
    ["Camera", "On-demand only"],
    ["Network mode", formatPerm(window.ULTRON?.getNetworkMode?.() || "offline")]
  ];
  const statusList = document.createElement("div");
  statusList.className = "oracle-live-list privacy-status-list";
  for (const [k, v] of rows) {
    const row = document.createElement("div");
    row.className = "oracle-live-item";
    const keyEl = document.createElement("span");
    keyEl.textContent = k;
    const valEl = document.createElement("span");
    valEl.className = "oracle-live-meta";
    valEl.textContent = v;
    row.append(keyEl, valEl);
    statusList.append(row);
  }
  node.append(statusList);
  const notifBtn = drawer.querySelector('[data-command="enable notifications"]');
  if (notifBtn) {
    notifBtn.hidden = notifPerm === "granted";
  }
  const auditLabel = document.createElement("h4");
  auditLabel.textContent = "LOCAL SECURITY AUDIT";
  node.append(auditLabel);
  const auditOutput = document.createElement("pre");
  auditOutput.className = "telemetry-diagnostics";
  auditOutput.setAttribute("aria-live", "polite");
  auditOutput.textContent = "Select View Audit Log to see recent local activity.";
  node.append(auditOutput);
  const viewAudit = makeButton("VIEW AUDIT LOG", "drawer-action", () => {
    const entries = window.ULTRON?.security?.audit?.list?.() || [];
    auditOutput.textContent = entries.length
      ? entries.map(x => new Date(x.at).toLocaleString() + " · " + x.command + " · " + x.outcome).join("\n")
      : "No audit entries.";
  });
  const clearAudit = makeButton("CLEAR AUDIT LOG", "drawer-action", () => {
    if (!confirm("Clear the local security audit history on this device?")) return;
    window.ULTRON?.security?.audit?.clear?.();
    auditOutput.textContent = "Audit history cleared.";
  });
  node.append(viewAudit, clearAudit);

  const permissionHeading = document.createElement("h4");
  permissionHeading.textContent = "COMMAND PERMISSIONS";
  node.append(permissionHeading);
  const permissionList = document.createElement("ul");
  permissionList.className = "study-list";
  for (const cmd of window.ULTRON?.listTools?.() || []) {
    const item = document.createElement("li");
    item.textContent = cmd.name + " · " + cmd.permissionLevel;
    permissionList.append(item);
  }
  node.append(permissionList);
  const clearNote = document.createElement("p");
  clearNote.textContent = "To remove saved data, use the app's own clear commands or browser site-data settings. Export a backup before restoring or clearing.";
  node.append(clearNote);
}

function mountEncryptedBackup() {
  const mount = $("encryptedBackupMount");
  if (mount) mountEncryptedBackupPanel({ mount, documentRef: document, storage: window.localStorage });
}

function mountStudyHub() {
  const mount = $("studyMount");
  const api = window.ULTRON?.study;
  if (mount && api) mountStudyHubPanel({ mount, study: api });
  const universeMount = $("universeMount");
  if (universeMount && api && !neuralUniverse) {
    neuralUniverse = mountNeuralUniverse({ mount: universeMount, study: api, memory: window.ULTRON?.memory, documentRef: document });
  }
  const tasksMount = $("tasksMount");
  if (tasksMount && window.ULTRON?.tasks && !taskDashboard) {
    taskDashboard = mountTaskDashboard({ mount: tasksMount, runtime: window.ULTRON, documentRef: document, confirmAction: msg => window.confirm(msg) });
  }
}

function pollStudyReminders() {
  const api = window.ULTRON?.study;
  if (!api) return;
  for (const reminder of api.reminders.due()) {
    api.reminders.markNotified(reminder.id);
    if ("Notification" in window && Notification.permission === "granted") {
      try { new Notification("ORACLE reminder", { body: reminder.title }); } catch {}
    }
    if (typeof window.say === "function") window.say("Reminder: " + reminder.title);
    else window.dispatchEvent(new CustomEvent("oracle:reminder-due", { detail: { title: reminder.title } }));
  }
}
if (!window.__oracleReminderPoll) window.__oracleReminderPoll = setInterval(pollStudyReminders, 15000);
if (!window.__oracleNetworkCountdownPoll) window.__oracleNetworkCountdownPoll = setInterval(() => {
  if (window.ULTRON?.isOnline?.()) syncNetworkBar();
}, 30000);

window.addEventListener("ultron:ready", () => {
  mountExisting();
  mountEmergencyLockControl({ mount: $("systemsMount"), runtime: window.ULTRON, confirmAction: message => window.confirm(message) });
  mountStudyHub();
  mountEncryptedBackup();
  mountPrivacy();
  syncNetworkBar();
  statusLayer?.refresh();
  if (window.ULTRON?.isEmergencyLocked?.()) {
    const banner = $("emergencyBanner");
    if (banner) banner.hidden = false;
    livingCore?.setState("locked");
  }
});
window.addEventListener("oracle:network-mode", () => {
  syncNetworkBar();
  mountPrivacy();
  lastSnapshotSignature = "";
  renderLiveSnapshot();
});
setTimeout(() => {
  mountExisting();
  mountStudyHub();
  mountPrivacy();
  syncNetworkBar();
}, 0);
