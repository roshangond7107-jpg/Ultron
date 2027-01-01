/**
 * ORACLE V2 Unified UI System Coordinator.
 * Unifies the 7 architectural pillars (Living Intelligence, Command Deck,
 * Dimensional Interface, Black Intelligence, Neural Universe, Adaptive
 * Interface, and Cinematic Reactor) under one deterministic state attribute
 * `html[data-ov2-state]` without duplicating existing app logic.
 */

export const ORACLE_V2_PILLARS = Object.freeze([
  "living-intelligence",
  "command-deck",
  "dimensional-interface",
  "black-intelligence",
  "neural-universe",
  "adaptive-interface",
  "cinematic-reactor"
]);

const VALID_OV2_STATES = new Set([
  "idle",
  "listening",
  "speaking",
  "thinking",
  "restarting",
  "locked"
]);

export function resolveAdaptiveVisualState({
  micState = "idle",
  locked = false,
  speaking = false
} = {}) {
  if (locked) return "locked";
  if (speaking) return "speaking";
  const normalized = String(micState || "").trim().toLowerCase();
  return VALID_OV2_STATES.has(normalized) ? normalized : "idle";
}

export function initOracleV2System({
  documentRef = globalThis.document,
  MutationObserverRef = globalThis.MutationObserver
} = {}) {
  if (!documentRef?.documentElement) return null;
  const root = documentRef.documentElement;
  root.dataset.ov2System = "v2";

  const applyState = (override = null) => {
    const micEl = documentRef.getElementById?.("mic");
    const locked = Boolean(root.classList?.contains?.("emergency-locked"));
    const nextState = resolveAdaptiveVisualState({
      micState: override ?? micEl?.dataset?.state ?? "idle",
      locked
    });
    root.dataset.ov2State = nextState;
    return nextState;
  };

  applyState();

  const micEl = documentRef.getElementById?.("mic");
  let observer = null;
  if (micEl && typeof MutationObserverRef === "function") {
    observer = new MutationObserverRef(() => applyState());
    observer.observe(micEl, { attributes: true, attributeFilter: ["data-state"] });
  }

  return Object.freeze({
    pillars: ORACLE_V2_PILLARS,
    setState: next => applyState(next),
    getState: () => root.dataset.ov2State || "idle",
    dispose: () => observer?.disconnect?.()
  });
}
