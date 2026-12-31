/**
 * ORACLE / ULTRON Home experience: greeting hero, quick-action tiles and a right-hand
 * live dock. Every value shown is read from real local data; nothing is simulated.
 */

const STORE_KEY = "oracle";
const TILE_GLYPHS = Object.freeze({
  "good morning": "☀",
  "my tasks": "☑",
  "timetable today": "▦",
  "start quiz": "?",
  "read notes": "✎",
  "help": "i"
});
const TILE_SUBTITLES = Object.freeze({
  "good morning": "Daily briefing",
  "my tasks": "Check pending",
  "timetable today": "Today's slots",
  "start quiz": "Test yourself",
  "read notes": "Saved notes",
  "help": "All commands"
});

const FOLLOW_UP_DEFAULT = Object.freeze([
  ["Plan my day", "plan my day"],
  ["My tasks", "my tasks"],
  ["Start quiz", "start quiz"],
  ["Study notes", "read notes"]
]);

export function selectFollowUpSuggestions(lastText = "", mode = "oracle") {
  const sample = String(lastText || "").toLowerCase();
  const isUltron = String(mode || "").toLowerCase() === "ultron";
  if (/modes[\s\S]*time[\s\S]*study/i.test(sample) || /\btype "help"\b/i.test(sample)) {
    return Object.freeze([
      ["Plan my day", "plan my day"],
      ["My tasks", "my tasks"],
      ["Timetable today", "timetable today"],
      [isUltron ? "Oracle mode" : "Ultron mode", isUltron ? "switch to Oracle mode" : "switch to Ultron mode"]
    ]);
  }
  if (/\b(task|pending reminder|good morning|good afternoon|good evening|directive)\b/.test(sample)) {
    return Object.freeze([
      ["My tasks", "my tasks"],
      ["Timetable today", "timetable today"],
      ["25m focus timer", "set a timer for 25 minutes"],
      ["My reminders", "my reminders"]
    ]);
  }
  if (/\b(quiz|question|lesson|flashcard|biology|study)\b/.test(sample)) {
    return Object.freeze([
      ["Start quiz", "start quiz"],
      ["Weak topics", "weak topics"],
      ["My lessons", "my lessons"],
      ["Study summary", "study summary"]
    ]);
  }
  if (/\b(note|backup|saved)\b/.test(sample)) {
    return Object.freeze([
      ["Read notes", "read notes"],
      ["My tasks", "my tasks"],
      ["Back up data", "back up my data"],
      ["Plan my day", "plan my day"]
    ]);
  }
  return FOLLOW_UP_DEFAULT;
}

export function buildGreeting(hour, { name = "", mode = "oracle" } = {}) {
  const h = Number.isFinite(Number(hour)) ? Math.floor(Number(hour)) : 12;
  const cleanName = String(name || "").trim().slice(0, 40);
  if (String(mode).toLowerCase() === "ultron") {
    return Object.freeze({
      title: cleanName ? `Directive console online, ${cleanName}.` : "Directive console online.",
      subtitle: "Awaiting your command."
    });
  }
  const part = h >= 5 && h < 12 ? "Good Morning" : h >= 12 && h < 17 ? "Good Afternoon" : h >= 17 && h < 22 ? "Good Evening" : "Good Night";
  return Object.freeze({
    title: cleanName ? `${part}, ${cleanName}` : part,
    subtitle: "Let's turn your goals into reality."
  });
}

export function readHomeData(storage, runtime = null) {
  let raw = {};
  try {
    const parsed = JSON.parse(storage?.getItem?.(STORE_KEY) || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) raw = parsed;
  } catch { raw = {}; }
  const list = value => (Array.isArray(value) ? value : []);
  const tasks = list(raw.tasks).map(item => (typeof item === "string" ? item : String(item?.title || item?.text || ""))).filter(Boolean);
  const events = list(raw.events)
    .filter(item => item && typeof item === "object")
    .map(item => ({ msg: String(item.msg || "Reminder"), at: Number.isFinite(item.at) ? item.at : null }))
    .sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity));
  let facts = 0;
  let projects = 0;
  try { facts = runtime?.memory?.facts?.()?.length || 0; } catch { facts = 0; }
  try { projects = runtime?.memory?.projects?.()?.length || 0; } catch { projects = 0; }
  const nameList = list(raw.name);
  return Object.freeze({
    name: typeof nameList[0] === "string" ? nameList[0] : "",
    tasks,
    events,
    notes: list(raw.notes).length,
    quiz: list(raw.quiz).length,
    facts,
    projects,
    online: Boolean(runtime?.isOnline?.()),
    helperConnected: Boolean(runtime?.windows?.status?.()?.connected)
  });
}

function el(documentRef, tag, className, text) {
  const node = documentRef.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatTime(ms) {
  try { return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch { return "Scheduled"; }
}

function card(documentRef, heading, meta, rows) {
  const wrap = el(documentRef, "section", "oracle-live-card");
  const head = el(documentRef, "div", "oracle-live-head");
  head.append(el(documentRef, "span", "", heading), el(documentRef, "span", "oracle-live-meta", meta));
  const list = el(documentRef, "div", "oracle-live-list");
  for (const [label, value] of rows) {
    const row = el(documentRef, "div", "oracle-live-item");
    row.append(el(documentRef, "span", "", String(label).slice(0, 52)), el(documentRef, "span", "oracle-live-meta", String(value)));
    list.append(row);
  }
  wrap.append(head, list);
  return wrap;
}

export function mountHomeExperience({
  documentRef = globalThis.document,
  windowRef = globalThis.window,
  frame,
  chatPane,
  runtimeProvider = () => windowRef?.ULTRON,
  storage = globalThis.localStorage,
  onRunCommand = () => {},
  onOpenPanel = () => {},
  now = () => new Date()
} = {}) {
  if (!documentRef || !frame || !chatPane) return null;
  const root = documentRef.documentElement;
  const logEl = documentRef.getElementById?.("log");
  let destroyed = false;
  let userPinnedHome = false;
  let userToggledRail = false;
  let lastCompactState = null;

  function scrollLogToBottom() {
    if (!logEl) return;
    if (typeof logEl.scrollHeight === "number") {
      logEl.scrollTop = logEl.scrollHeight;
    }
  }

  function countMessages() {
    if (!logEl) return 0;
    if (typeof logEl.querySelectorAll === "function") {
      return logEl.querySelectorAll(".msg-row").length;
    }
    return (logEl.children || []).filter(n => /\bmsg-row\b/.test(String(n?.className || ""))).length;
  }

  if (root?.dataset) root.dataset.homeView = countMessages() > 0 ? "chat" : "home";

  const hero = el(documentRef, "section", "home-hero");
  hero.id = "homeHero";
  hero.setAttribute("aria-label", "Welcome");
  const brand = el(documentRef, "div", "home-hero-brand", "ORACLE");
  const kicker = el(documentRef, "span", "home-hero-kicker", "Your Personal AI Companion");
  const title = el(documentRef, "h2", "home-hero-title");
  const subtitle = el(documentRef, "p", "home-hero-sub");
  hero.append(brand, kicker, title, subtitle);

  const stage = chatPane.querySelector?.(".stage");
  if (stage?.insertAdjacentElement) stage.insertAdjacentElement("afterend", hero);
  else chatPane.prepend(hero);

  const dock = el(documentRef, "aside", "oracle-right-dock");
  dock.id = "oracleRightDock";
  dock.setAttribute("aria-label", "Live overview");
  frame.append(dock);

  const resumeBtn = el(documentRef, "button", "home-resume-btn", "Resume conversation →");
  resumeBtn.id = "homeResumeChat";
  resumeBtn.type = "button";
  resumeBtn.hidden = true;
  resumeBtn.setAttribute("aria-label", "Open conversation history");
  chatPane.append(resumeBtn);

  const pulseBar = el(documentRef, "div", "home-pulse-bar");
  pulseBar.id = "homePulseBar";
  pulseBar.setAttribute("aria-label", "Workspace live summary");
  chatPane.append(pulseBar);

  const backHomeBtn = el(documentRef, "button", "hud-mini-btn chat-back-home", "← Home");
  backHomeBtn.id = "chatBackHome";
  backHomeBtn.type = "button";
  backHomeBtn.setAttribute("aria-label", "Return to Home view");
  const quickRow = chatPane.querySelector?.(".stage-quick-row") || documentRef.querySelector?.(".stage-quick-row");
  if (quickRow?.append) quickRow.append(backHomeBtn);
  else chatPane.append(backHomeBtn);

  function syncResumeButton() {
    const count = countMessages();
    resumeBtn.hidden = count === 0;
    resumeBtn.textContent = count > 0 ? `Resume conversation (${count}) →` : "Resume conversation →";
  }

  function setView(next, { userAction = true } = {}) {
    const view = next === "chat" ? "chat" : "home";
    if (view === "home" && userAction) userPinnedHome = true;
    else if (view === "chat") userPinnedHome = false;
    if (root?.dataset) root.dataset.homeView = view;
    syncResumeButton();
    if (typeof windowRef?.CustomEvent === "function" && typeof windowRef?.dispatchEvent === "function") {
      windowRef.dispatchEvent(new windowRef.CustomEvent("oracle:home-view", { detail: { view } }));
    }
    if (view === "chat") {
      scrollLogToBottom();
      const later = () => { if (!destroyed && getView() === "chat") scrollLogToBottom(); };
      if (typeof windowRef?.requestAnimationFrame === "function") windowRef.requestAnimationFrame(later);
      else Promise.resolve().then(later);
    }
    return view;
  }

  function getView() {
    return root?.dataset?.homeView === "chat" ? "chat" : "home";
  }

  const ACCENT_KEY = "oracle-accent-color";
  const ACCENTS = ["cyan", "violet", "emerald", "amber"];
  let activeAccent = "cyan";
  try {
    const saved = storage?.getItem?.(ACCENT_KEY);
    if (ACCENTS.includes(saved)) activeAccent = saved;
  } catch { activeAccent = "cyan"; }
  if (root?.dataset) root.dataset.accentColor = activeAccent;

  function setAccent(accent) {
    const next = ACCENTS.includes(accent) ? accent : "cyan";
    activeAccent = next;
    if (root?.dataset) root.dataset.accentColor = next;
    try { storage?.setItem?.(ACCENT_KEY, next); } catch {}
    lastSignature = "";
    refresh();
    return next;
  }

  const navRail = documentRef.getElementById?.("oracleNavRail");
  const railToggleBtn = navRail?.querySelector?.(".oracle-rail-toggle") || null;
  let railProfile = null;
  let railNameEl = null;
  let railStatusEl = null;
  let railDotEl = null;
  if (navRail?.append) {
    railProfile = el(documentRef, "div", "home-rail-profile");
    railProfile.id = "homeRailProfile";
    railDotEl = el(documentRef, "span", "home-rail-status-dot");
    railDotEl.setAttribute("aria-hidden", "true");
    const metaWrap = el(documentRef, "div", "home-rail-profile-meta");
    railNameEl = el(documentRef, "div", "home-rail-profile-name", "Local Workspace");
    railStatusEl = el(documentRef, "div", "home-rail-profile-status", "Offline · Ready");
    metaWrap.append(railNameEl, railStatusEl);
    railProfile.append(railDotEl, metaWrap);
    const railFooter = navRail.querySelector?.(".oracle-rail-footer");
    if (railFooter && typeof navRail.insertBefore === "function") navRail.insertBefore(railProfile, railFooter);
    else navRail.append(railProfile);
  }

  const cleanups = [];
  const bind = (target, type, fn, options) => {
    if (!target?.addEventListener) return;
    target.addEventListener(type, fn, options);
    cleanups.push(() => target.removeEventListener?.(type, fn, options));
  };
  bind(resumeBtn, "click", () => setView("chat"));
  bind(backHomeBtn, "click", () => setView("home", { userAction: true }));
  bind(railToggleBtn, "click", () => {
    if (!root.classList?.contains?.("hud-compact")) userToggledRail = true;
  });
  // Capture phase reveals #log before main.js appends and scrolls on submit.
  bind(documentRef.getElementById?.("f"), "submit", () => setView("chat"), true);
  bind(documentRef.getElementById?.("chips"), "click", event => {
    const target = event?.target;
    if (!target || target === documentRef.getElementById?.("chips")) {
      if (target) return;
    }
    setView("chat");
  });
  bind(documentRef.getElementById?.("mic"), "click", () => setView("chat"));
  bind(documentRef.querySelector?.('[data-rail-section="home"]'), "click", () => setView("home", { userAction: true }));

  const inputEl = documentRef.getElementById?.("t");
  const syncPlaceholder = mode => {
    if (!inputEl) return;
    if (typeof inputEl.placeholder !== "string" && typeof inputEl.setAttribute !== "function") return;
    const text = String(mode).toLowerCase() === "ultron"
      ? "Enter directive or command…"
      : "Ask me anything...";
    inputEl.placeholder = text;
  };
  syncPlaceholder(root.dataset?.assistantMode || "oracle");

  const statusBar = documentRef.getElementById?.("hudStatusBar");
  let paletteTrigger = null;
  let telemetryToggle = null;
  let overviewToggle = null;
  if (statusBar) {
    paletteTrigger = el(documentRef, "button", "hud-mini-btn home-option-toggle palette-trigger", "⌘ K");
    paletteTrigger.id = "paletteTrigger";
    paletteTrigger.type = "button";
    paletteTrigger.setAttribute("aria-label", "Open quick command palette");
    paletteTrigger.setAttribute("aria-haspopup", "dialog");
    paletteTrigger.setAttribute("aria-controls", "oracleQuickPalette");
    paletteTrigger.addEventListener("click", () => openPalette());

    telemetryToggle = el(documentRef, "button", "hud-mini-btn home-option-toggle", "Details ▾");
    telemetryToggle.id = "telemetryToggle";
    telemetryToggle.type = "button";
    telemetryToggle.setAttribute("aria-expanded", "false");
    telemetryToggle.setAttribute("aria-label", "Show or hide live telemetry badges");
    telemetryToggle.addEventListener("click", () => {
      const open = root.classList?.toggle?.("show-hud-details") ?? false;
      telemetryToggle.setAttribute("aria-expanded", String(open));
      telemetryToggle.textContent = open ? "Details ▴" : "Details ▾";
    });

    overviewToggle = el(documentRef, "button", "hud-mini-btn home-option-toggle", "Overview");
    overviewToggle.id = "overviewDockToggle";
    overviewToggle.type = "button";
    overviewToggle.setAttribute("aria-expanded", "false");
    overviewToggle.setAttribute("aria-label", "Show or hide live overview dock");
    overviewToggle.addEventListener("click", () => {
      const open = root.classList?.toggle?.("show-overview-dock") ?? false;
      overviewToggle.setAttribute("aria-expanded", String(open));
      overviewToggle.textContent = open ? "Hide overview" : "Overview";
    });

    statusBar.append(paletteTrigger, telemetryToggle, overviewToggle);
  }

  // Contextual follow-up pills above the composer in Chat View.
  const suggestionBar = el(documentRef, "div", "chat-suggestions");
  suggestionBar.id = "chatSuggestions";
  suggestionBar.setAttribute("aria-label", "Suggested follow-ups");
  let lastSuggestionKey = "";
  function renderFollowUps(lastMsgText = "") {
    const mode = root?.dataset?.assistantMode || "oracle";
    const list = selectFollowUpSuggestions(lastMsgText, mode);
    const key = JSON.stringify(list);
    if (key === lastSuggestionKey && suggestionBar.children?.length) return;
    lastSuggestionKey = key;
    const pills = list.map(([label, cmd]) => {
      const chip = el(documentRef, "button", "chat-suggestion-pill", label);
      chip.type = "button";
      chip.dataset.suggestionCmd = cmd;
      chip.addEventListener("click", () => {
        setView("chat");
        onRunCommand(cmd);
      });
      return chip;
    });
    suggestionBar.replaceChildren(...pills);
  }
  renderFollowUps("");
  chatPane.append(suggestionBar);

  // Quick Command Palette (Ctrl/Cmd + K) — Raycast-style local command & workspace launcher.
  const paletteOverlay = el(documentRef, "div", "oracle-palette-overlay");
  paletteOverlay.id = "oracleQuickPalette";
  paletteOverlay.hidden = true;
  paletteOverlay.setAttribute("role", "dialog");
  paletteOverlay.setAttribute("aria-modal", "true");
  paletteOverlay.setAttribute("aria-label", "Quick command palette");

  const paletteCard = el(documentRef, "div", "oracle-palette-card");
  const paletteInput = el(documentRef, "input", "oracle-palette-input");
  paletteInput.id = "paletteSearch";
  paletteInput.type = "text";
  paletteInput.placeholder = "Jump to workspace, run a command, or search notes...";
  paletteInput.setAttribute("aria-label", "Search commands and workspaces");
  paletteInput.setAttribute("autocomplete", "off");
  const paletteList = el(documentRef, "div", "oracle-palette-list");
  paletteList.setAttribute("role", "listbox");
  const paletteHint = el(documentRef, "div", "oracle-palette-hint", "↑↓ Navigate  ·  Enter Run  ·  Esc Close");
  paletteCard.append(paletteInput, paletteList, paletteHint);
  paletteOverlay.append(paletteCard);
  (documentRef.body || frame).append(paletteOverlay);

  let paletteItems = [];
  let paletteIndex = 0;

  function clickControl(id) {
    documentRef.getElementById?.(id)?.click?.();
  }

  function clickRail(sectionId) {
    const btn = documentRef.querySelector?.(`[data-rail-section="${sectionId}"]`);
    if (btn?.click) btn.click();
    else onOpenPanel();
  }

  function buildPaletteItems() {
    const items = [
      { group: "Action", label: "Plan my day", hint: "Briefing", run: () => { setView("chat"); onRunCommand("plan my day"); } },
      { group: "Action", label: "Check my tasks", hint: "Tasks", run: () => { setView("chat"); onRunCommand("my tasks"); } },
      { group: "Action", label: "Start a quiz", hint: "Study", run: () => { setView("chat"); onRunCommand("start quiz"); } },
      { group: "Action", label: "Read my notes", hint: "Notes", run: () => { setView("chat"); onRunCommand("read notes"); } },
      { group: "View", label: "Go to Home", hint: "Home", run: () => setView("home") },
      { group: "View", label: "Open Chat View", hint: "Chat", run: () => setView("chat") },
      { group: "View", label: "Toggle Overview dock", hint: "Panel", run: () => overviewToggle?.click?.() },
      { group: "View", label: "Toggle Compact HUD", hint: "HUD", run: () => clickControl("compactStageToggle") },
      { group: "Mode", label: "Switch ORACLE / ULTRON", hint: "Identity", run: () => clickControl("modeToggle") },
      { group: "Mode", label: "Toggle Online / Offline", hint: "Network", run: () => clickControl("quickNetworkToggle") },
      { group: "Workspace", label: "Study Hub", hint: "Open", run: () => clickRail("study") },
      { group: "Workspace", label: "Local Memory", hint: "Open", run: () => clickRail("memory") },
      { group: "Workspace", label: "Neural Universe", hint: "Open", run: () => clickRail("universe") },
      { group: "Workspace", label: "Task Operations", hint: "Open", run: () => clickRail("tasks") },
      { group: "Workspace", label: "Live Systems", hint: "Open", run: () => clickRail("systems") },
      { group: "Workspace", label: "Settings", hint: "Open", run: () => clickRail("settings") },
      { group: "Workspace", label: "Diagnostics", hint: "Open", run: () => clickRail("diagnostics") },
      { group: "Workspace", label: "Privacy & Permissions", hint: "Open", run: () => clickRail("privacy") }
    ];
    try {
      const raw = JSON.parse(storage?.getItem?.(STORE_KEY) || "{}");
      if (raw && typeof raw === "object") {
        for (const t of Array.isArray(raw.tasks) ? raw.tasks.slice(0, 6) : []) {
          const text = typeof t === "string" ? t : String(t?.title || t?.text || "");
          if (text) items.push({ group: "Task", label: text.slice(0, 60), hint: "Ask", run: () => { setView("chat"); onRunCommand(text); } });
        }
        for (const n of Array.isArray(raw.notes) ? raw.notes.slice(0, 6) : []) {
          const text = typeof n === "string" ? n : String(n?.title || n?.body || "");
          if (text) items.push({ group: "Note", label: text.slice(0, 60), hint: "Recall", run: () => { setView("chat"); onRunCommand(text); } });
        }
      }
    } catch {}
    return items;
  }

  function renderPaletteList() {
    const q = String(paletteInput.value || "").trim().toLowerCase();
    const all = buildPaletteItems();
    paletteItems = q
      ? all.filter(it => `${it.label} ${it.group} ${it.hint}`.toLowerCase().includes(q))
      : all.slice(0, 12);
    if (paletteIndex >= paletteItems.length) paletteIndex = 0;
    const rows = paletteItems.map((it, idx) => {
      const row = el(documentRef, "button", `oracle-palette-item${idx === paletteIndex ? " is-active" : ""}`);
      row.type = "button";
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", String(idx === paletteIndex));
      row.dataset.paletteIndex = String(idx);
      const label = el(documentRef, "span", "oracle-palette-label", it.label);
      const meta = el(documentRef, "span", "oracle-palette-meta", `${it.group} · ${it.hint}`);
      row.append(label, meta);
      row.addEventListener("click", () => {
        closePalette();
        it.run();
      });
      return row;
    });
    if (!rows.length) {
      rows.push(el(documentRef, "div", "oracle-palette-empty", "No matching commands or saved items."));
    }
    paletteList.replaceChildren(...rows);
  }

  function openPalette() {
    paletteOverlay.hidden = false;
    paletteInput.value = "";
    paletteIndex = 0;
    renderPaletteList();
    paletteInput.focus?.();
  }

  function closePalette() {
    paletteOverlay.hidden = true;
  }

  bind(paletteOverlay, "click", event => {
    if (event?.target === paletteOverlay) closePalette();
  });
  bind(paletteInput, "input", () => {
    paletteIndex = 0;
    renderPaletteList();
  });
  bind(paletteInput, "keydown", event => {
    if (event?.key === "ArrowDown") {
      event.preventDefault?.();
      if (paletteItems.length) {
        paletteIndex = (paletteIndex + 1) % paletteItems.length;
        renderPaletteList();
      }
    } else if (event?.key === "ArrowUp") {
      event.preventDefault?.();
      if (paletteItems.length) {
        paletteIndex = (paletteIndex - 1 + paletteItems.length) % paletteItems.length;
        renderPaletteList();
      }
    } else if (event?.key === "Enter") {
      event.preventDefault?.();
      const chosen = paletteItems[paletteIndex];
      if (chosen) {
        closePalette();
        chosen.run();
      }
    } else if (event?.key === "Escape") {
      event.preventDefault?.();
      closePalette();
    }
  });
  bind(windowRef, "keydown", event => {
    const key = String(event?.key || "").toLowerCase();
    if ((event?.ctrlKey || event?.metaKey) && key === "k") {
      event.preventDefault?.();
      if (paletteOverlay.hidden) openPalette();
      else closePalette();
    } else if (key === "escape" && !paletteOverlay.hidden) {
      event.preventDefault?.();
      closePalette();
    }
  });

  let lastSignature = "";

  function syncLayoutForHud() {
    if (!navRail) return;
    const isCompact = Boolean(root.classList?.contains?.("hud-compact"));
    const compactChanged = lastCompactState !== null && isCompact !== lastCompactState;
    if (isCompact) {
      if (compactChanged || lastCompactState === null) {
        navRail.classList?.toggle?.("is-expanded", false);
        railToggleBtn?.setAttribute?.("aria-expanded", "false");
        root.classList?.toggle?.("show-overview-dock", false);
        if (overviewToggle) {
          overviewToggle.setAttribute("aria-expanded", "false");
          overviewToggle.textContent = "Overview";
        }
      }
    } else if ((compactChanged || lastCompactState === null || !userToggledRail) && !userToggledRail && Number(windowRef?.innerWidth) >= 1100) {
      navRail.classList?.toggle?.("is-expanded", true);
      railToggleBtn?.setAttribute?.("aria-expanded", "true");
    }
    lastCompactState = isCompact;
  }

  function decorateTiles(data = null) {
    const chips = documentRef.getElementById?.("chips");
    if (!chips) return;
    const counts = data ? {
      "good morning": data.events.length ? `${data.events.length} today` : "",
      "my tasks": data.tasks.length ? `${data.tasks.length}` : "",
      "timetable today": "",
      "start quiz": data.quiz ? `${data.quiz}` : "",
      "read notes": data.notes ? `${data.notes}` : "",
      "help": "⌘K"
    } : {};
    for (const btn of chips.children || []) {
      const label = String(btn.textContent || "").trim().toLowerCase();
      const key = Object.keys(TILE_GLYPHS).find(k => label === k || (k === "timetable today" && label === "timetable"));
      if (btn.dataset && !btn.dataset.glyph) btn.dataset.glyph = key ? TILE_GLYPHS[key] : "•";
      if (btn.dataset && !btn.dataset.sub) btn.dataset.sub = key ? TILE_SUBTITLES[key] : "";
      if (btn.dataset && key) {
        const badge = counts[key] || "";
        if (badge) btn.dataset.count = badge;
        else delete btn.dataset.count;
      }
    }
  }

  function refresh() {
    if (destroyed) return;
    syncLayoutForHud();
    const data = readHomeData(storage, runtimeProvider());
    const mode = root.dataset?.assistantMode || "oracle";
    const isUltron = String(mode).toLowerCase() === "ultron";
    const uiTheme = root.dataset?.uiTheme || "jarvis";
    const isCompact = Boolean(root.classList?.contains?.("hud-compact"));
    syncPlaceholder(mode);
    const greet = buildGreeting(now().getHours(), { name: data.name, mode });
    brand.textContent = isUltron ? "ULTRON" : "ORACLE";
    kicker.textContent = isUltron
      ? "Directive Engine"
      : "Your Personal AI Companion";
    title.textContent = greet.title;
    subtitle.textContent = greet.subtitle;
    decorateTiles(data);

    const makePulsePill = (text, cls, onClick) => {
      const pill = el(documentRef, "button", `home-pulse-pill ${cls}`, text);
      pill.type = "button";
      pill.addEventListener("click", onClick);
      return pill;
    };
    pulseBar.replaceChildren(
      makePulsePill(
        data.tasks.length ? `${data.tasks.length} Pending task${data.tasks.length === 1 ? "" : "s"}` : "All tasks clear",
        data.tasks.length ? "is-highlight" : "",
        () => { setView("chat"); onRunCommand("my tasks"); }
      ),
      makePulsePill(
        `${data.notes} Note${data.notes === 1 ? "" : "s"} · ${data.facts} Memory fact${data.facts === 1 ? "" : "s"}`,
        "",
        () => clickRail("memory")
      ),
      makePulsePill(
        data.online ? "Online · Temporary gate" : "Offline · Privacy locked",
        data.online ? "is-online" : "",
        () => clickControl("quickNetworkToggle")
      ),
      makePulsePill("⌘K Command Palette", "is-accent", () => openPalette())
    );
    const latestRow = logEl?.children?.length ? logEl.children[logEl.children.length - 1] : null;
    const latestText = typeof latestRow?.textContent === "string" && latestRow.textContent
      ? latestRow.textContent
      : typeof latestRow?.text === "function" ? latestRow.text() : "";
    renderFollowUps(latestText);
    if (countMessages() > 0 && !userPinnedHome && getView() === "home") {
      setView("chat", { userAction: false });
    } else {
      syncResumeButton();
    }
    if (railNameEl && railStatusEl) {
      railNameEl.textContent = data.name || "Local Workspace";
      railStatusEl.textContent = data.helperConnected
        ? "Helper Connected"
        : data.online
          ? "Online · Ready"
          : "Offline · Ready";
      railDotEl?.classList?.toggle?.("is-online", Boolean(data.online || data.helperConnected));
    }

    const signature = JSON.stringify([mode, uiTheme, isCompact, activeAccent, data.tasks.slice(0, 3), data.events.slice(0, 2), data.notes, data.quiz, data.facts, data.projects, data.online, data.helperConnected]);
    if (signature === lastSignature) return;
    lastSignature = signature;

    const upcoming = [
      ...data.events.slice(0, 2).map(e => [e.msg, e.at ? formatTime(e.at) : "Scheduled"]),
      ...data.tasks.slice(0, 3).map(t => [t, "Task"])
    ].slice(0, 4);
    if (!upcoming.length) upcoming.push(["Nothing pending", "Clear"]);

    const optionsCard = el(documentRef, "section", "oracle-live-card home-quick-options-card");
    const optionsHead = el(documentRef, "div", "oracle-live-head");
    optionsHead.append(el(documentRef, "span", "", "Quick options"), el(documentRef, "span", "oracle-live-meta", "Controls"));
    const optionsGrid = el(documentRef, "div", "home-quick-options");
    const makeOptionBtn = (label, targetId, actionKey) => {
      const btn = el(documentRef, "button", "home-option-btn", label);
      btn.type = "button";
      btn.dataset.homeOption = actionKey;
      btn.addEventListener("click", () => {
        documentRef.getElementById?.(targetId)?.click?.();
        scheduleRefresh();
      });
      return btn;
    };
    optionsGrid.append(
      makeOptionBtn(isUltron ? "Mode: ULTRON" : "Mode: ORACLE", "modeToggle", "mode"),
      makeOptionBtn(data.online ? "Go offline" : "Go online", "quickNetworkToggle", "network"),
      makeOptionBtn("Quick Palette", "paletteTrigger", "palette"),
      makeOptionBtn(isCompact ? "Expand HUD" : "Compact HUD", "compactStageToggle", "compact")
    );
    optionsCard.append(optionsHead, optionsGrid);

    const accentCard = el(documentRef, "section", "oracle-live-card home-accent-card");
    const accentHead = el(documentRef, "div", "oracle-live-head");
    accentHead.append(el(documentRef, "span", "", "Theme accent"), el(documentRef, "span", "oracle-live-meta", activeAccent));
    const swatchRow = el(documentRef, "div", "home-accent-swatches");
    for (const color of ACCENTS) {
      const swatch = el(documentRef, "button", `home-accent-swatch swatch-${color}${color === activeAccent ? " is-active" : ""}`);
      swatch.type = "button";
      swatch.dataset.accentSwatch = color;
      swatch.setAttribute("aria-label", `Set accent color to ${color}`);
      swatch.setAttribute("aria-pressed", String(color === activeAccent));
      swatch.addEventListener("click", () => setAccent(color));
      swatchRow.append(swatch);
    }
    accentCard.append(accentHead, swatchRow);

    dock.replaceChildren(
      card(documentRef, "Upcoming", `${data.tasks.length} tasks · ${data.events.length} reminders`, upcoming),
      card(documentRef, "Knowledge hub", "Local", [
        ["Saved notes", data.notes],
        ["Quiz questions", data.quiz],
        ["Memory facts", data.facts],
        ["Projects", data.projects]
      ]),
      card(documentRef, "System", isUltron ? "ULTRON" : "ORACLE", [
        ["Network", data.online ? "Online (temporary)" : "Offline"],
        ["Windows helper", data.helperConnected ? "Connected" : "Not connected"]
      ]),
      optionsCard,
      accentCard
    );
    const more = el(documentRef, "button", "drawer-action home-dock-more", "OPEN WORKSPACE PANELS");
    more.type = "button";
    more.addEventListener("click", () => onOpenPanel());
    dock.append(more);
  }

  let scheduled = false;
  function scheduleRefresh() {
    if (destroyed || scheduled) return;
    scheduled = true;
    const run = () => { scheduled = false; refresh(); };
    if (typeof windowRef?.requestAnimationFrame === "function") windowRef.requestAnimationFrame(run);
    else Promise.resolve().then(run);
  }

  const log = documentRef.getElementById?.("log");
  const observers = [];
  if (log && typeof windowRef?.MutationObserver === "function") {
    const logObserver = new windowRef.MutationObserver(() => {
      scheduleRefresh();
      if (!destroyed) {
        if (countMessages() > 0 && !userPinnedHome && getView() === "home") {
          setView("chat", { userAction: false });
        } else if (getView() === "chat") {
          scrollLogToBottom();
        }
      }
    });
    logObserver.observe(log, { childList: true });
    observers.push(logObserver);
  }
  if (typeof windowRef?.MutationObserver === "function") {
    const modeObserver = new windowRef.MutationObserver(scheduleRefresh);
    modeObserver.observe(root, { attributes: true, attributeFilter: ["data-assistant-mode", "data-ui-theme", "class"] });
    observers.push(modeObserver);
  }
  for (const type of ["oracle:task-update", "oracle:network-mode", "oracle:windows-agent-update", "oracle:theme-change", "storage", "ultron:ready", "resize"]) {
    bind(windowRef, type, scheduleRefresh);
  }

  refresh();
  if (getView() === "chat") scrollLogToBottom();
  // Re-sync after sibling dashboard initialization sets the default placeholder.
  Promise.resolve().then(() => { if (!destroyed) refresh(); });

  return Object.freeze({
    refresh,
    setView,
    getView,
    setAccent,
    openPalette,
    closePalette,
    destroy() {
      destroyed = true;
      for (const off of cleanups) off();
      for (const o of observers) o.disconnect();
      hero.remove();
      dock.remove();
      railProfile?.remove?.();
      resumeBtn.remove();
      pulseBar.remove();
      backHomeBtn.remove();
      suggestionBar.remove();
      paletteOverlay.remove();
      paletteTrigger?.remove?.();
      telemetryToggle?.remove?.();
      overviewToggle?.remove?.();
    },
    run: onRunCommand
  });
}
