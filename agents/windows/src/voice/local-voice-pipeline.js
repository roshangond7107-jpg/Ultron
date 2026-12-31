/**
 * W-003..W-006 — Headless Windows local voice pipeline (wake word, mic privacy/VAD,
 * local multilingual STT adapter with honest evaluation catalog & typed fallback,
 * and local TTS turn-taking / barge-in coordinator).
 *
 * Works when the browser PWA is closed. Requires zero paid APIs or cloud accounts.
 */

const DEFAULT_WAKE_PHRASES = Object.freeze([
  "hey oracle",
  "hi oracle",
  "hello oracle",
  "ok oracle",
  "okay oracle",
  "hey ultron",
  "oracle",
  "ultron",
  "wake"
]);
const MAX_WAKE_PHRASES = 12;
const MAX_PHRASE_LEN = 40;
const MAX_TTS_QUEUE = 12;

export const LOCAL_STT_PROFILES = Object.freeze([
  Object.freeze({
    id: "whisper.cpp-tiny",
    languages: Object.freeze(["en", "hi", "hinglish"]),
    approxRamMb: 280,
    approxDiskMb: 75,
    offline: true,
    notes: "Fastest local CPU option for low-end laptops; adequate accuracy on short commands."
  }),
  Object.freeze({
    id: "whisper.cpp-base",
    languages: Object.freeze(["en", "hi", "hinglish"]),
    approxRamMb: 520,
    approxDiskMb: 145,
    offline: true,
    notes: "Better Hindi/Hinglish recognition than tiny while remaining CPU-viable."
  }),
  Object.freeze({
    id: "vosk-small",
    languages: Object.freeze(["en", "hi"]),
    approxRamMb: 160,
    approxDiskMb: 50,
    offline: true,
    notes: "Ultra-light streaming recognition; limited mixed-script Hinglish accuracy."
  }),
  Object.freeze({
    id: "typed-fallback",
    languages: Object.freeze(["en", "hi", "hinglish"]),
    approxRamMb: 0,
    approxDiskMb: 0,
    offline: true,
    notes: "Always-available typed command fallback when no local STT runtime is installed."
  })
]);

function normalizeText(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** W-003: Configurable local wake-word detector that runs headless without a browser. */
export function createLocalWakeWordDetector({
  phrases = DEFAULT_WAKE_PHRASES,
  enabled = true,
  cooldownMs = 1500,
  now = () => Date.now()
} = {}) {
  let isEnabled = Boolean(enabled);
  let lastTriggerAt = -Infinity;
  let activePhrases = [];

  function setPhrases(list) {
    const clean = [];
    for (const raw of Array.isArray(list) ? list : []) {
      const text = normalizeText(raw).toLowerCase().slice(0, MAX_PHRASE_LEN);
      if (text && !clean.includes(text)) clean.push(text);
      if (clean.length >= MAX_WAKE_PHRASES) break;
    }
    // Longest phrase first so "hey oracle" matches before "oracle".
    activePhrases = clean.sort((a, b) => b.length - a.length);
    return [...activePhrases];
  }

  setPhrases(phrases.length ? phrases : DEFAULT_WAKE_PHRASES);

  function evaluateTranscript(rawText) {
    if (!isEnabled) return Object.freeze({ detected: false, reason: "disabled", phrase: null, command: "" });
    const text = normalizeText(rawText);
    if (!text) return Object.freeze({ detected: false, reason: "empty", phrase: null, command: "" });

    const ts = Number(now());
    for (const phrase of activePhrases) {
      const pattern = new RegExp(`^${escapeRegex(phrase)}(?:\\b|[\\s,:;.!?-]+)(.*)$`, "i");
      const match = text.match(pattern);
      if (match) {
        if (ts - lastTriggerAt < cooldownMs) {
          return Object.freeze({ detected: false, reason: "cooldown", phrase, command: "" });
        }
        lastTriggerAt = ts;
        const command = normalizeText(match[1]).replace(/^[,:;.!?-]+\s*/, "");
        return Object.freeze({ detected: true, reason: "matched", phrase, command });
      }
    }
    return Object.freeze({ detected: false, reason: "no-match", phrase: null, command: "" });
  }

  return Object.freeze({
    evaluateTranscript,
    setEnabled(next) { isEnabled = Boolean(next); return isEnabled; },
    isEnabled: () => isEnabled,
    setPhrases,
    getPhrases: () => [...activePhrases],
    resetCooldown() { lastTriggerAt = -Infinity; }
  });
}

/** Computes root-mean-square energy of normalized PCM samples in [-1, 1]. */
export function computeFrameRms(samples) {
  if (!samples || typeof samples.length !== "number" || samples.length === 0) return 0;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = Number(samples[i]);
    if (!Number.isFinite(v)) continue;
    const clamped = Math.max(-1, Math.min(1, v));
    sum += clamped * clamped;
    count++;
  }
  return count === 0 ? 0 : Math.sqrt(sum / count);
}

/**
 * W-004: Microphone privacy controller, visible listening states, local energy-based VAD,
 * and bounded wake-triggered recording window. Never retains audio after stop/mute/lock.
 */
export function createMicPrivacyController({
  granted = false,
  vadThreshold = 0.025,
  adaptiveNoiseFloor = true,
  noiseFloorAlpha = 0.08,
  noiseMultiplier = 2.5,
  maxRecordMs = 12000,
  silenceMs = 1200,
  now = () => Date.now(),
  onState = null
} = {}) {
  let micGranted = Boolean(granted);
  let muted = false;
  let locked = false;
  let state = micGranted ? "idle" : "denied";
  let recordStartedAt = null;
  let lastSpeechAt = null;
  let frameCount = 0;
  let noiseFloor = 0;

  function effectiveVadThreshold() {
    if (!adaptiveNoiseFloor || noiseFloor <= 0) return vadThreshold;
    return Math.max(vadThreshold, noiseFloor * noiseMultiplier);
  }

  function emit(nextState, reason = "") {
    state = nextState;
    const snapshot = getState();
    onState?.({ ...snapshot, reason });
    return snapshot;
  }

  function getState() {
    return Object.freeze({
      state,
      granted: micGranted,
      muted,
      locked,
      listening: state === "listening" || state === "recording",
      frameCount
    });
  }

  function clearBuffer() {
    recordStartedAt = null;
    lastSpeechAt = null;
    frameCount = 0;
  }

  function startListening({ wakeTriggered = true } = {}) {
    if (locked) return emit("locked", "emergency-lock");
    if (!micGranted) return emit("denied", "permission-required");
    if (muted) return emit("muted", "mic-muted");
    clearBuffer();
    if (wakeTriggered) {
      recordStartedAt = Number(now());
      lastSpeechAt = recordStartedAt;
      return emit("recording", "wake-triggered");
    }
    return emit("listening", "armed");
  }

  function processAudioFrame(samples) {
    if (locked || !micGranted || muted || (state !== "listening" && state !== "recording")) {
      return Object.freeze({ speech: false, rms: 0, state, action: "ignored" });
    }
    const rms = computeFrameRms(samples);
    const effectiveThreshold = effectiveVadThreshold();
    const speech = rms >= effectiveThreshold;
    if (adaptiveNoiseFloor && !speech && Number.isFinite(rms)) {
      noiseFloor = noiseFloor === 0
        ? rms
        : (noiseFloor * (1 - noiseFloorAlpha)) + (rms * noiseFloorAlpha);
    }
    const ts = Number(now());

    if (state === "listening") {
      if (speech) {
        recordStartedAt = ts;
        lastSpeechAt = ts;
        frameCount = 1;
        emit("recording", "vad-speech-start");
        return Object.freeze({ speech: true, rms, noiseFloor, effectiveThreshold, state, action: "started-recording" });
      }
      return Object.freeze({ speech: false, rms, noiseFloor, effectiveThreshold, state, action: "waiting" });
    }

    frameCount++;
    if (speech) lastSpeechAt = ts;
    if (recordStartedAt !== null && ts - recordStartedAt >= maxRecordMs) {
      clearBuffer();
      emit("processing", "max-duration");
      return Object.freeze({ speech, rms, noiseFloor, effectiveThreshold, state, action: "finalize-max-duration" });
    }
    if (lastSpeechAt !== null && ts - lastSpeechAt >= silenceMs) {
      clearBuffer();
      emit("processing", "vad-silence-end");
      return Object.freeze({ speech: false, rms, noiseFloor, effectiveThreshold, state, action: "finalize-silence" });
    }
    return Object.freeze({ speech, rms, noiseFloor, effectiveThreshold, state, action: "recording" });
  }

  function stop(reason = "stopped") {
    clearBuffer();
    if (locked) return emit("locked", "emergency-lock");
    if (!micGranted) return emit("denied", "permission-required");
    return emit(muted ? "muted" : "idle", reason);
  }

  return Object.freeze({
    getState,
    setGranted(next) {
      micGranted = Boolean(next);
      clearBuffer();
      if (locked) return emit("locked", "emergency-lock");
      return emit(micGranted ? (muted ? "muted" : "idle") : "denied", micGranted ? "permission-granted" : "permission-denied");
    },
    setMuted(next) {
      muted = Boolean(next);
      clearBuffer();
      if (locked) return emit("locked", "emergency-lock");
      if (!micGranted) return emit("denied", "permission-required");
      return emit(muted ? "muted" : "idle", muted ? "mic-muted" : "mic-unmuted");
    },
    lock() {
      locked = true;
      clearBuffer();
      return emit("locked", "emergency-lock");
    },
    unlock() {
      locked = false;
      clearBuffer();
      return emit(!micGranted ? "denied" : muted ? "muted" : "idle", "unlocked");
    },
    startListening,
    processAudioFrame,
    stop
  });
}

/**
 * W-005: Local Hindi/English/Hinglish STT adapter with honest typed fallback.
 * Never invokes external/cloud APIs.
 */
export function createLocalSttAdapter({
  engineId = "typed-fallback",
  language = "auto",
  transcribeFn = null
} = {}) {
  const SUPPORTED_LANGS = new Set(["auto", "en", "hi", "hinglish"]);
  let activeLang = SUPPORTED_LANGS.has(language) ? language : "auto";
  const profile = LOCAL_STT_PROFILES.find(p => p.id === engineId) || LOCAL_STT_PROFILES[LOCAL_STT_PROFILES.length - 1];

  async function transcribe(audioPayload, { typedFallback = "" } = {}) {
    const cleanFallback = normalizeText(typedFallback);
    if (typeof transcribeFn === "function" && profile.id !== "typed-fallback") {
      try {
        const result = await transcribeFn(audioPayload, { engineId: profile.id, language: activeLang });
        const text = normalizeText(result?.text ?? result);
        if (text) {
          return Object.freeze({ ok: true, engine: profile.id, language: activeLang, text, usedFallback: false });
        }
      } catch {
        // Fall through cleanly to typed fallback without leaking raw engine errors.
      }
    }
    if (cleanFallback) {
      return Object.freeze({ ok: true, engine: "typed-fallback", language: activeLang, text: cleanFallback, usedFallback: true });
    }
    return Object.freeze({
      ok: false,
      engine: "typed-fallback",
      language: activeLang,
      text: "",
      usedFallback: true,
      message: "No local STT engine is installed; type your command instead."
    });
  }

  return Object.freeze({
    getProfile: () => profile,
    listProfiles: () => LOCAL_STT_PROFILES,
    getLanguage: () => activeLang,
    setLanguage(next) {
      if (SUPPORTED_LANGS.has(next)) activeLang = next;
      return activeLang;
    },
    transcribe
  });
}

/**
 * W-006: Local TTS turn-taking coordinator with bounded FIFO queue and instant barge-in.
 * Each utterance settles at most once so cancellation races cannot skip queued items.
 */
export function createLocalTtsTurnController({
  speakFn = null,
  stopFn = null,
  onState = null,
  onInterrupt = null
} = {}) {
  const queue = [];
  let state = "idle";
  let currentToken = 0;
  let active = false;

  function setState(next, detail = "") {
    state = next;
    onState?.({ state, queued: queue.length, detail });
    return state;
  }

  function pump() {
    if (active || !queue.length) {
      if (!active && !queue.length) setState("idle");
      return;
    }
    const item = queue.shift();
    const token = ++currentToken;
    active = true;
    setState("speaking", item.text.slice(0, 48));

    let settled = false;
    const finish = outcome => {
      if (settled || token !== currentToken) return;
      settled = true;
      active = false;
      item.resolve(Object.freeze({ ok: outcome === "done", outcome, text: item.text }));
      pump();
    };

    if (typeof speakFn !== "function") {
      finish("done");
      return;
    }
    try {
      Promise.resolve(speakFn(item.text, {
        language: item.language,
        isCancelled: () => token !== currentToken
      })).then(() => finish("done"), () => finish("error"));
    } catch {
      finish("error");
    }
  }

  function enqueue(rawText, { language = "auto" } = {}) {
    const text = normalizeText(rawText);
    if (!text) return Promise.resolve(Object.freeze({ ok: false, outcome: "empty", text: "" }));
    if (queue.length >= MAX_TTS_QUEUE) {
      return Promise.resolve(Object.freeze({ ok: false, outcome: "queue-full", text }));
    }
    return new Promise(resolve => {
      queue.push({ text, language, resolve });
      pump();
    });
  }

  function interrupt(reason = "barge-in") {
    currentToken++;
    const hadActive = active;
    active = false;
    const dropped = queue.splice(0, queue.length);
    for (const item of dropped) {
      item.resolve(Object.freeze({ ok: false, outcome: "interrupted", text: item.text }));
    }
    try { stopFn?.(); } catch {}
    if (hadActive || dropped.length) {
      onInterrupt?.({ reason, dropped: dropped.length });
      setState("interrupted", reason);
    }
    return Object.freeze({ interrupted: hadActive, dropped: dropped.length, reason });
  }

  return Object.freeze({
    enqueue,
    interrupt,
    getState: () => Object.freeze({ state, active, queued: queue.length })
  });
}
