import { splitSpeechResults } from "./speech-transcript.js";

const FATAL_REASONS = new Set([
  "not-allowed",
  "service-not-allowed",
  "audio-capture",
  "network",
  "language-not-supported",
  "unsupported",
  "start-failed",
  "restart-limit"
]);

function mediaErrorReason(error) {
  const name = String(error?.name || "");
  if (name === "NotAllowedError" || name === "SecurityError") return "not-allowed";
  if (name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError") return "audio-capture";
  if (name === "NotReadableError" || name === "TrackStartError") return "audio-capture";
  if (name === "TimeoutError") return "mic-timeout";
  return "mic-error";
}

/**
 * Browser SpeechRecognition controller with permission preflight, continuous
 * restart with backoff, explicit cancellation and clean state transitions.
 * All browser APIs are injectable so behaviour can be tested without a mic.
 */
export function createVoiceSession({
  Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition,
  getUserMedia = globalThis.navigator?.mediaDevices?.getUserMedia?.bind(globalThis.navigator.mediaDevices),
  queryPermission = globalThis.navigator?.permissions?.query?.bind(globalThis.navigator.permissions),
  setTimeoutFn = globalThis.setTimeout,
  clearTimeoutFn = globalThis.clearTimeout,
  onState = () => {},
  onInterim = () => {},
  onFinal = () => {},
  onError = () => {},
  restartDelay = 350,
  maxRestartDelay = 4000,
  maxRestarts = 8,
  permissionTimeout = 15000,
  lang: initialLanguage = "en-IN"
} = {}) {
  let recognition = null;
  let state = "idle";
  let lang = initialLanguage;
  let continuous = false;
  let want = false;
  let cancelled = false;
  let permission = "unknown";
  let restartTimer = null;
  let restarts = 0;
  let session = 0;

  const supported = Boolean(Recognition);

  function setState(next) {
    if (state === next) return;
    state = next;
    onState(next, { lang, continuous, supported });
  }

  function detach(rec) {
    if (!rec) return;
    try {
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      rec.abort?.();
    } catch {}
  }

  function clearRestart() {
    if (restartTimer !== null) {
      clearTimeoutFn(restartTimer);
      restartTimer = null;
    }
  }

  function scheduleRestart() {
    restarts += 1;
    if (restarts > maxRestarts) {
      want = false;
      setState("idle");
      onError({ reason: "restart-limit", fatal: true });
      return;
    }
    const delay = Math.min(restartDelay * 2 ** (restarts - 1), maxRestartDelay);
    setState("restarting");
    restartTimer = setTimeoutFn(() => {
      restartTimer = null;
      if (want) begin();
    }, delay);
  }

  function begin() {
    if (!want || recognition || !Recognition) return;
    const id = ++session;
    let rec;
    try {
      rec = new Recognition();
    } catch (error) {
      want = false;
      setState("idle");
      onError({ reason: "start-failed", fatal: true, error });
      return;
    }
    recognition = rec;
    rec.lang = lang;
    rec.continuous = continuous;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      if (id !== session) return;
      setState("listening");
    };
    rec.onresult = event => {
      if (id !== session) return;
      const { finalText, interimText } = splitSpeechResults(event?.results, event?.resultIndex || 0);
      if (interimText) onInterim(interimText);
      if (finalText) {
        restarts = 0;
        onFinal(finalText);
      }
    };
    rec.onerror = event => {
      if (id !== session) return;
      const reason = event?.error || "unknown";
      if (reason === "no-speech" || reason === "aborted") return;
      const fatal = FATAL_REASONS.has(reason);
      if (fatal) want = false;
      onError({ reason, fatal });
      if (fatal) {
        clearRestart();
        setState("idle");
      }
    };
    rec.onend = () => {
      if (id !== session) return;
      recognition = null;
      if (want && continuous && !cancelled) scheduleRestart();
      else setState("idle");
    };

    try {
      rec.start();
    } catch (error) {
      recognition = null;
      if (want && continuous && !cancelled) scheduleRestart();
      else {
        want = false;
        setState("idle");
        onError({ reason: "start-failed", fatal: true, error });
      }
    }
  }

  async function start({ lang: nextLanguage, continuous: nextContinuous } = {}) {
    if (!supported) {
      onError({ reason: "unsupported", fatal: true });
      return false;
    }
    if (typeof nextLanguage === "string" && nextLanguage) lang = nextLanguage;
    const previousContinuous = continuous;
    if (typeof nextContinuous === "boolean") continuous = nextContinuous;
    if (recognition) {
      // Already active: apply a language or continuous-mode change by
      // restarting the recognizer so its settings match the session.
      const languageChanged = Boolean(nextLanguage && nextLanguage !== recognition.lang);
      const modeChanged = continuous !== previousContinuous;
      if (languageChanged || modeChanged) {
        session += 1;
        const rec = recognition;
        recognition = null;
        detach(rec);
        if (want) begin();
      }
      return true;
    }
    // A permission request is already in flight; keep it and let it start with
    // the updated language/mode instead of prompting twice.
    if (state === "requesting") return true;
    want = true;
    cancelled = false;
    restarts = 0;

    if (permission !== "granted" && typeof queryPermission === "function") {
      try {
        const status = await queryPermission({ name: "microphone" });
        if (status?.state === "denied") {
          permission = "denied";
          want = false;
          setState("idle");
          onError({ reason: "not-allowed", fatal: true });
          return false;
        }
        if (status?.state === "granted") permission = "granted";
      } catch {}
    }

    if (permission !== "granted" && typeof getUserMedia === "function") {
      setState("requesting");
      const id = ++session;
      let permissionTimer = null;
      try {
        const stream = await new Promise((resolve, reject) => {
          let settled = false;
          const finish = (callback, value) => {
            if (settled) return;
            settled = true;
            if (permissionTimer !== null) clearTimeoutFn(permissionTimer);
            callback(value);
          };
          if (permissionTimeout > 0) {
            permissionTimer = setTimeoutFn(() => {
              const error = new Error("Microphone permission timed out");
              error.name = "TimeoutError";
              finish(reject, error);
            }, permissionTimeout);
          }
          Promise.resolve().then(() => getUserMedia({ audio: true })).then(
            value => finish(resolve, value),
            error => finish(reject, error)
          );
        });
        try { stream?.getTracks?.().forEach(track => track.stop()); } catch {}
        if (id !== session || !want) return false;
        permission = "granted";
      } catch (error) {
        if (id !== session) return false;
        permission = "denied";
        want = false;
        setState("idle");
        onError({ reason: mediaErrorReason(error), fatal: true, error });
        return false;
      }
    }
    begin();
    return true;
  }

  function halt({ cancelled: wasCancelled = false } = {}) {
    want = false;
    continuous = false;
    cancelled = wasCancelled;
    clearRestart();
    session += 1;
    const rec = recognition;
    recognition = null;
    detach(rec);
    setState("idle");
  }

  function stop() { halt({ cancelled: false }); }
  function cancel() { halt({ cancelled: true }); }

  function setLanguage(nextLanguage) {
    if (typeof nextLanguage !== "string" || !nextLanguage) return;
    lang = nextLanguage;
    if (recognition) {
      session += 1;
      const rec = recognition;
      recognition = null;
      detach(rec);
      if (want) begin();
    }
  }

  function destroy() {
    halt({ cancelled: true });
    onState = () => {};
    onInterim = () => {};
    onFinal = () => {};
    onError = () => {};
  }

  return Object.freeze({
    start,
    stop,
    cancel,
    setLanguage,
    destroy,
    getState: () => state,
    getLanguage: () => lang,
    isActive: () => state === "listening" || state === "requesting" || state === "restarting",
    isSupported: () => supported
  });
}
