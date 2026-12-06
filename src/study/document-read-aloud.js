import { createSpeechOutput } from "../app/speech-output.js";
import { splitSpeechText } from "../app/voice-output.js";

const DEFAULT_MAX_CHARS = 60_000;
const MIN_RATE = 0.5;
const MAX_RATE = 2.0;

function clampRate(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 1;
  return Math.min(MAX_RATE, Math.max(MIN_RATE, Math.round(numeric * 100) / 100));
}

/**
 * Local document read-aloud controller for Study Hub.
 * Reuses the app's queued speech synthesis with chunk progress, speed control,
 * and pause/resume/stop state management.
 */
export function createDocumentReadAloud({
  createSpeechOutputFn = createSpeechOutput,
  synth = globalThis.speechSynthesis,
  Utterance = globalThis.SpeechSynthesisUtterance,
  maxChars = DEFAULT_MAX_CHARS
} = {}) {
  const listeners = new Set();
  const limit = Number.isFinite(maxChars) && maxChars > 0 ? Math.floor(maxChars) : DEFAULT_MAX_CHARS;

  let state = "idle";
  let source = "document";
  let rate = 1;
  let chunkIndex = 0;
  let totalChunks = 0;
  let truncated = false;

  const snapshot = () => Object.freeze({
    state,
    source,
    rate,
    chunkIndex,
    totalChunks,
    truncated
  });

  const notify = () => {
    const current = snapshot();
    for (const listener of listeners) {
      try { listener(current); } catch {}
    }
  };

  const speechOutput = createSpeechOutputFn({
    synth,
    Utterance,
    onState: (next) => {
      if (next === "idle") {
        state = "idle";
        chunkIndex = 0;
        totalChunks = 0;
        notify();
      } else if (next === "speaking" && state !== "speaking") {
        state = "speaking";
        notify();
      }
    },
    onChunk: () => {
      chunkIndex = Math.min(totalChunks || chunkIndex + 1, chunkIndex + 1);
      state = "speaking";
      notify();
    }
  });

  function start({ text = "", selectedText = "", rate: nextRate, lang = "auto", voiceURI = "" } = {}) {
    const selected = String(selectedText ?? "").trim();
    const doc = String(text ?? "").trim();
    const useSelection = selected.length >= 2;
    const raw = useSelection ? selected : doc;

    if (!raw) {
      return { ok: false, reason: "empty", state: snapshot() };
    }
    if (!synth || typeof Utterance !== "function") {
      return { ok: false, reason: "unavailable", state: snapshot() };
    }

    if (nextRate !== undefined) {
      rate = clampRate(nextRate);
    }

    truncated = raw.length > limit;
    const bounded = truncated ? raw.slice(0, limit) : raw;
    const chunks = splitSpeechText(bounded);
    if (!chunks.length) {
      return { ok: false, reason: "empty", state: snapshot() };
    }

    source = useSelection ? "selection" : "document";
    chunkIndex = 0;
    totalChunks = chunks.length;
    state = "speaking";

    const started = speechOutput.speak(bounded, { lang, voiceURI, rate });
    if (!started) {
      state = "idle";
      chunkIndex = 0;
      totalChunks = 0;
      truncated = false;
      notify();
      return { ok: false, reason: "unavailable", state: snapshot() };
    }

    notify();
    return { ok: true, reason: "", state: snapshot() };
  }

  function pause() {
    if (state !== "speaking" || typeof synth?.pause !== "function") return false;
    try { synth.pause(); } catch { return false; }
    state = "paused";
    notify();
    return true;
  }

  function resume() {
    if (state !== "paused" || typeof synth?.resume !== "function") return false;
    try { synth.resume(); } catch { return false; }
    state = "speaking";
    notify();
    return true;
  }

  function stop() {
    speechOutput.cancel();
    state = "idle";
    chunkIndex = 0;
    totalChunks = 0;
    truncated = false;
    notify();
  }

  function setRate(nextRate) {
    rate = clampRate(nextRate);
    notify();
    return rate;
  }

  function subscribe(listener) {
    if (typeof listener !== "function") return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return Object.freeze({
    start,
    pause,
    resume,
    stop,
    setRate,
    getState: snapshot,
    subscribe
  });
}
