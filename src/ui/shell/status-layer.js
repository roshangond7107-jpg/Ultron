/** Counts real stored local Study Hub records without inventing synthetic metrics. */
export function countLocalStudyRecords(study) {
  if (!study) return 0;
  let total = 0;
  for (const key of ["tasks", "notes", "timetable", "reminders", "exams", "flashcards", "mistakes", "lessons", "pdf"]) {
    try {
      const list = study[key]?.list?.();
      if (Array.isArray(list)) total += list.length;
    } catch {}
  }
  return total;
}

/**
 * Mounts truthful runtime status pills inside #hudStatusBar before #quickNetworkToggle.
 * Displays only verified local state (never simulated CPU, RAM, or cloud presence).
 */
export function mountRealStatusLayer({
  documentRef = globalThis.document,
  statusBar = documentRef?.getElementById?.("hudStatusBar"),
  runtimeProvider = () => globalThis.window?.ULTRON
} = {}) {
  if (!documentRef || !statusBar) return null;

  statusBar.querySelectorAll("[data-real-status-pill]").forEach(node => node.remove());

  const makePill = (key, initialText) => {
    const pill = documentRef.createElement("span");
    pill.className = "hud-pill hud-live-pill";
    pill.dataset.realStatusPill = key;
    pill.textContent = initialText;
    return pill;
  };

  const micPill = makePill("mic", "MIC · IDLE");
  const aiPill = makePill("ai", "AI · LOCAL ONLY");
  const helperPill = makePill("helper", "HELPER · NOT PAIRED");
  const memoryPill = makePill("memory", "LOCAL · 0 ITEMS");
  const tasksPill = makePill("tasks", "TASKS · IDLE");
  const sensorsPill = makePill("sensors", "SENSORS · ASK");
  const contextPill = makePill("context", "CONTEXT · CONVERSATION");

  const anchor = statusBar.querySelector("#quickNetworkToggle");
  for (const node of [micPill, aiPill, helperPill, memoryPill, tasksPill, sensorsPill, contextPill]) {
    if (anchor) statusBar.insertBefore(node, anchor);
    else statusBar.append(node);
  }

  let activeContext = "conversation";

  function refresh() {
    const runtime = runtimeProvider();
    const mic = documentRef.getElementById("mic");
    const statusText = String(documentRef.getElementById("status")?.textContent || "");
    const emergency = Boolean(runtime?.isEmergencyLocked?.());
    const rawMicState = String(mic?.dataset?.state || "idle").toUpperCase();
    micPill.textContent = emergency
      ? "CORE · LOCKED"
      : /blocked|denied/i.test(statusText) && rawMicState === "IDLE"
        ? "MIC · BLOCKED"
        : `MIC · ${rawMicState}`;

    const aiState = runtime?.ai?.status?.();
    aiPill.textContent = emergency
      ? "AI · LOCKED"
      : aiState?.configured
        ? `AI · ${String(aiState.provider || "READY").toUpperCase()}`
        : "AI · LOCAL ONLY";

    const helperConnected = Boolean(runtime?.windows?.status?.()?.connected);
    helperPill.textContent = helperConnected ? "HELPER · PAIRED" : "HELPER · NOT PAIRED";

    const localCount = countLocalStudyRecords(runtime?.study) +
      (Array.isArray(runtime?.memory?.facts?.()) ? runtime.memory.facts().length : 0);
    memoryPill.textContent = `LOCAL · ${localCount} ITEM${localCount === 1 ? "" : "S"}`;

    const activeTasks = (runtime?.tasks?.list?.() || []).filter(t => ["running", "waiting-approval", "queued"].includes(t.status)).length;
    tasksPill.textContent = activeTasks > 0 ? `TASKS · ${activeTasks} ACTIVE` : "TASKS · IDLE";

    const indicators = runtime?.security?.sensors?.indicators?.();
    if (indicators && typeof indicators === "object") {
      const entries = Object.entries(indicators);
      const activeList = entries.filter(([, s]) => s?.active).map(([k]) => k.slice(0, 3).toUpperCase());
      const blockedCount = entries.filter(([, s]) => s?.blocked).length;
      const profileName = runtime?.security?.autonomy?.getProfile?.() || "supervised";
      sensorsPill.textContent = activeList.length
        ? `SENSORS · ACTIVE:${activeList.join(",")} (${profileName})`
        : `SENSORS · ${blockedCount} BLOCKED (${profileName})`;
    } else {
      sensorsPill.textContent = emergency ? "SENSORS · LOCKED" : "SENSORS · GUARDED";
    }

    contextPill.textContent = `CONTEXT · ${activeContext.toUpperCase()}`;
    return {
      mic: micPill.textContent,
      ai: aiPill.textContent,
      helper: helperPill.textContent,
      memory: memoryPill.textContent,
      tasks: tasksPill.textContent,
      sensors: sensorsPill.textContent,
      context: contextPill.textContent
    };
  }

  refresh();

  return Object.freeze({
    refresh,
    setContext(contextName) {
      activeContext = String(contextName || "conversation").trim() || "conversation";
      return refresh();
    },
    pills: { micPill, aiPill, helperPill, memoryPill, tasksPill, sensorsPill, contextPill }
  });
}
