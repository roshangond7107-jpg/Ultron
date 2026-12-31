/**
 * ChatGPT / Astra-style Live Voice Mode overlay for ORACLE / ULTRON.
 * Provides a calm, full-focus animated orb, live caption readout, and instant
 * tap-to-interrupt controls backed strictly by existing real mic/TTS elements.
 */

const STATE_LABELS = Object.freeze({
  idle: "Tap orb to speak",
  listening: "Listening…",
  restarting: "Reconnecting mic…",
  speaking: "Speaking…",
  processing: "Thinking…"
});

export function mountVoiceModeOverlay({
  documentRef = globalThis.document,
  onToggleMic = null,
  onStopSpeaking = null,
  onClose = null
} = {}) {
  if (!documentRef?.body) return null;
  if (documentRef.getElementById("oracleVoiceModeOverlay")) return null;

  const el = (tag, props = {}, children = []) => {
    const node = documentRef.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "dataset" && v && typeof v === "object") Object.assign(node.dataset, v);
      else if (k.startsWith("aria-")) node.setAttribute(k, String(v));
      else node[k] = v;
    }
    for (const child of children) if (child) node.append(child);
    return node;
  };

  let isOpen = false;
  let currentState = "idle";

  const launchBtn = el("button", {
    id: "voiceModeLaunchBtn",
    type: "button",
    className: "hud-mini-btn voice-mode-launch-btn",
    textContent: "Live voice",
    "aria-label": "Open live voice mode",
    "aria-haspopup": "dialog"
  });

  const overlay = el("div", {
    id: "oracleVoiceModeOverlay",
    className: "voice-mode-overlay",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Live voice conversation",
    hidden: true,
    dataset: { voiceState: "idle" }
  });

  const modeBadge = el("span", { className: "voice-mode-badge", textContent: "ORACLE · LIVE VOICE" });
  const closeBtn = el("button", {
    type: "button",
    className: "voice-mode-icon-btn voice-mode-close-btn",
    textContent: "×",
    "aria-label": "Close live voice mode"
  });

  const header = el("div", { className: "voice-mode-header" }, [modeBadge, closeBtn]);

  const orbRingOuter = el("span", { className: "voice-orb-ring voice-orb-ring-outer", "aria-hidden": "true" });
  const orbRingInner = el("span", { className: "voice-orb-ring voice-orb-ring-inner", "aria-hidden": "true" });
  const orbCore = el("span", { className: "voice-orb-core", "aria-hidden": "true" });

  const orbButton = el("button", {
    id: "voiceModeOrbBtn",
    type: "button",
    className: "voice-mode-orb",
    "aria-label": "Start or interrupt voice conversation",
    dataset: { voiceState: "idle" }
  }, [orbRingOuter, orbRingInner, orbCore]);

  const stateLabel = el("p", {
    className: "voice-mode-state",
    "aria-live": "polite",
    textContent: STATE_LABELS.idle
  });

  const caption = el("p", {
    className: "voice-mode-caption",
    "aria-live": "polite",
    textContent: "Say \"wake\" or tap the orb to start talking hands-free."
  });

  const micCtrl = el("button", {
    type: "button",
    className: "voice-mode-pill-btn",
    textContent: "Mute / Talk",
    "aria-label": "Toggle microphone"
  });
  const stopCtrl = el("button", {
    type: "button",
    className: "voice-mode-pill-btn",
    textContent: "Interrupt",
    "aria-label": "Stop speaking"
  });
  const endCtrl = el("button", {
    type: "button",
    className: "voice-mode-pill-btn voice-mode-end-btn",
    textContent: "End",
    "aria-label": "End live voice mode"
  });

  const controls = el("div", { className: "voice-mode-controls" }, [micCtrl, stopCtrl, endCtrl]);
  overlay.append(header, el("div", { className: "voice-mode-stage" }, [orbButton, stateLabel, caption]), controls);

  function setState(nextState, nextCaption) {
    const clean = STATE_LABELS[nextState] ? nextState : "idle";
    currentState = clean;
    overlay.dataset.voiceState = clean;
    orbButton.dataset.voiceState = clean;
    stateLabel.textContent = STATE_LABELS[clean];
    const labelNorm = STATE_LABELS[clean].toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const rawCap = typeof nextCaption === "string" ? nextCaption.trim() : "";
    const capNorm = rawCap.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const isDuplicate = !capNorm ||
      capNorm === labelNorm ||
      capNorm === "tap the core to speak" ||
      capNorm.startsWith("listening") && clean === "listening" ||
      capNorm.startsWith("speaking") && clean === "speaking";
    if (isDuplicate) {
      caption.textContent = clean === "listening"
        ? "Speak naturally — I'm listening."
        : clean === "speaking"
          ? "Tap the orb or Interrupt to stop."
          : "Say \"wake\" or tap the orb to start talking hands-free.";
    } else {
      caption.textContent = rawCap;
    }
  }

  function syncModeBadge() {
    const mode = documentRef.documentElement?.getAttribute?.("data-assistant-mode") === "ultron" ? "ULTRON" : "ORACLE";
    modeBadge.textContent = `${mode} · LIVE VOICE`;
  }

  function setOpen(next) {
    isOpen = Boolean(next);
    overlay.hidden = !isOpen;
    if (isOpen) syncModeBadge();
    else onClose?.();
  }

  function triggerMic() {
    if (typeof onToggleMic === "function") onToggleMic();
    else documentRef.getElementById("mic")?.click?.();
  }

  function triggerStop() {
    if (typeof onStopSpeaking === "function") onStopSpeaking();
    else documentRef.getElementById("stopSpeaking")?.click?.();
  }

  launchBtn.addEventListener("click", () => {
    setOpen(true);
    if (currentState === "idle") triggerMic();
  });
  orbButton.addEventListener("click", () => {
    if (currentState === "speaking") triggerStop();
    else triggerMic();
  });
  micCtrl.addEventListener("click", triggerMic);
  stopCtrl.addEventListener("click", triggerStop);
  closeBtn.addEventListener("click", () => setOpen(false));
  endCtrl.addEventListener("click", () => {
    triggerStop();
    setOpen(false);
  });

  const quickRow = documentRef.querySelector?.(".stage-quick-row");
  if (quickRow) quickRow.append(launchBtn);
  documentRef.body.append(overlay);

  return Object.freeze({
    setOpen,
    setState,
    isOpen: () => isOpen,
    getState: () => currentState
  });
}
