export const VALID_CONTEXTS = Object.freeze(["conversation", "study", "coding", "research", "operations", "idle"]);
export const VALID_IDLE_CONFIGS = Object.freeze(["ambient", "universe", "standby", "reactor"]);

/**
 * Classifies real activity from command text, active workspace tab, or runtime state.
 * Never fabricates activity; returns "idle" only when explicitly inactive or requested.
 */
export function detectActivityContext({
  commandText = "",
  activeTab = "home",
  helperConnected = false,
  mode = "oracle",
  idleElapsedMs = 0,
  idleThresholdMs = 45000
} = {}) {
  const text = String(commandText || "").trim().toLowerCase();

  if (/\b(windows?|notepad|calculator|folders?|files?|screenshots?|clipboard|approve|deny|systems?|lock|diagnostics?|audio|volume|notification)\b/.test(text)) {
    return "operations";
  }
  if (/\b(code|coding|debug|javascript|python|typescript|git|repo|compile|refactor|function|test suite|html|css)\b/.test(text)) {
    return "coding";
  }
  if (/\b(pdfs?|ocr|documents?|cite|citations?|compare|research|summary|explain|universe|knowledge|search)\b/.test(text)) {
    return "research";
  }
  if (/\b(study|tasks?|notes?|quiz(?:zes)?|exams?|flashcards?|timetable|reminders?|focus|lessons?|revise|revision|streak)\b/.test(text)) {
    return "study";
  }

  if (activeTab === "study") return "study";
  if (activeTab === "universe" || activeTab === "memory") return "research";
  if (activeTab === "systems" || activeTab === "tasks" || activeTab === "diagnostics" || activeTab === "privacy") return "operations";

  if (idleElapsedMs >= idleThresholdMs && !text) return "idle";
  if (helperConnected && mode === "ultron" && !text && activeTab === "home") return "operations";
  return "conversation";
}

/** Chooses the context-appropriate idle visualization preset without altering active tabs. */
export function selectAdaptiveIdlePreset({
  lastNonIdleContext = "conversation",
  helperConnected = false,
  mode = "oracle",
  pinnedPreset = null
} = {}) {
  if (pinnedPreset && VALID_IDLE_CONFIGS.includes(pinnedPreset)) return pinnedPreset;
  if (String(mode).toLowerCase() === "ultron") return "reactor";
  if (lastNonIdleContext === "research") return "universe";
  if (lastNonIdleContext === "operations" || helperConnected) return "standby";
  return "ambient";
}

/**
 * Mounts the non-intrusive Adaptive Context bar inside the main workspace.
 * Surfaces strictly relevant contextual controls and allows pinned idle presets.
 */
export function mountAdaptiveContextController({
  documentRef = globalThis.document,
  host = null,
  statusLayer = null,
  livingCore = null,
  onOpenWorkspace = () => {},
  onRunCommand = () => {},
  idleThresholdMs = 45000,
  now = Date.now
} = {}) {
  if (!documentRef) return null;

  let currentContext = "conversation";
  let lastActiveContext = "conversation";
  let pinnedIdlePreset = null;
  let lastInteractionAt = now();
  let lastMode = documentRef.documentElement?.dataset?.assistantMode || "oracle";
  let lastHelperConnected = false;
  let activeTab = "home";

  const bar = documentRef.createElement("div");
  bar.id = "oracleContextBar";
  bar.className = "oracle-context-bar";
  bar.setAttribute("aria-label", "Adaptive context controls");

  const label = documentRef.createElement("span");
  label.className = "oracle-context-label";
  const actionsWrap = documentRef.createElement("div");
  actionsWrap.className = "oracle-context-actions";
  bar.append(label, actionsWrap);

  if (host) {
    const chips = host.querySelector?.("#chips");
    if (chips) host.insertBefore(bar, chips);
    else host.append(bar);
  }

  function makeAction(text, handler, active = false) {
    const btn = documentRef.createElement("button");
    btn.type = "button";
    btn.className = "oracle-context-btn" + (active ? " is-active" : "");
    btn.textContent = text;
    btn.addEventListener("click", handler);
    return btn;
  }

  function render() {
    const idlePreset = selectAdaptiveIdlePreset({
      lastNonIdleContext: lastActiveContext,
      helperConnected: lastHelperConnected,
      mode: lastMode,
      pinnedPreset: pinnedIdlePreset
    });

    livingCore?.setIdlePreset?.(idlePreset);
    statusLayer?.setContext?.(currentContext);
    bar.dataset.context = currentContext;
    bar.dataset.idlePreset = idlePreset;

    const actions = [];
    if (currentContext === "study") {
      label.textContent = "STUDY CONTEXT";
      actions.push(
        makeAction("Open Study Hub", () => onOpenWorkspace("study")),
        makeAction("Neural Universe", () => onOpenWorkspace("universe")),
        makeAction("Focus 25/5", () => onRunCommand("focus timer"))
      );
    } else if (currentContext === "coding") {
      label.textContent = "CODING WORKSPACE";
      actions.push(
        makeAction("Projects & Memory", () => onOpenWorkspace("memory")),
        makeAction("Task Queue", () => onOpenWorkspace("tasks")),
        makeAction("System & Files", () => onOpenWorkspace("systems"))
      );
    } else if (currentContext === "research") {
      label.textContent = "RESEARCH & MEMORY";
      actions.push(
        makeAction("Explore Universe", () => onOpenWorkspace("universe")),
        makeAction("Documents & OCR", () => onOpenWorkspace("study")),
        makeAction("Memory Bank", () => onOpenWorkspace("memory"))
      );
    } else if (currentContext === "operations") {
      label.textContent = "OPERATIONS & SYSTEM";
      actions.push(
        makeAction("Windows & Approvals", () => onOpenWorkspace("systems")),
        makeAction("Diagnostics", () => onOpenWorkspace("diagnostics")),
        makeAction("Privacy Audit", () => onOpenWorkspace("privacy"))
      );
    } else if (currentContext === "idle") {
      label.textContent = `IDLE · ${idlePreset.toUpperCase()}`;
      for (const preset of VALID_IDLE_CONFIGS) {
        actions.push(makeAction(preset, () => {
          pinnedIdlePreset = pinnedIdlePreset === preset ? null : preset;
          render();
        }, idlePreset === preset));
      }
    } else {
      label.textContent = "CONVERSATION";
      actions.push(
        makeAction("Study Hub", () => onOpenWorkspace("study")),
        makeAction("Universe", () => onOpenWorkspace("universe")),
        makeAction("Systems", () => onOpenWorkspace("systems"))
      );
    }

    actionsWrap.replaceChildren(...actions);
    return { context: currentContext, idlePreset, pinnedIdlePreset };
  }

  function update({
    commandText = "",
    tab = activeTab,
    helperConnected = lastHelperConnected,
    mode = lastMode,
    markInteraction = false
  } = {}) {
    activeTab = tab || "home";
    lastHelperConnected = Boolean(helperConnected);
    lastMode = mode || "oracle";
    if (markInteraction) lastInteractionAt = now();

    const detected = detectActivityContext({
      commandText,
      activeTab,
      helperConnected: lastHelperConnected,
      mode: lastMode,
      idleElapsedMs: now() - lastInteractionAt,
      idleThresholdMs
    });

    currentContext = detected;
    if (detected !== "idle") lastActiveContext = detected;
    return render();
  }

  render();

  return Object.freeze({
    element: bar,
    update,
    setPinnedIdlePreset(preset) {
      pinnedIdlePreset = VALID_IDLE_CONFIGS.includes(preset) ? preset : null;
      return render();
    },
    getState() {
      return {
        context: currentContext,
        lastActiveContext,
        idlePreset: bar.dataset.idlePreset,
        pinnedIdlePreset
      };
    }
  });
}
