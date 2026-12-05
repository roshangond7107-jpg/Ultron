import { splitSpeechText, pickSpeechVoice, detectSpeechLanguage } from "./voice-output.js";

/**
 * Queued speech synthesis with chunking, voice selection and clean cancellation.
 * Injectable synth/Utterance make the behaviour testable without a browser.
 */
export function createSpeechOutput({
  synth = globalThis.speechSynthesis,
  Utterance = globalThis.SpeechSynthesisUtterance,
  getVoices = () => synth?.getVoices?.() || [],
  onState = () => {},
  onChunk = () => {},
  watchdogMs = 900,
  maxUtteranceMs
} = {}) {
  let queue = [];
  let generation = 0;
  let speaking = false;
  let watchdog = null;

  function clearWatchdog() {
    if (watchdog !== null) {
      clearTimeout(watchdog);
      watchdog = null;
    }
  }

  function setSpeaking(next) {
    if (speaking === next) return;
    speaking = next;
    onState(next ? "speaking" : "idle");
  }

  function cancel() {
    clearWatchdog();
    generation += 1;
    queue = [];
    try { synth?.cancel?.(); } catch {}
    setSpeaking(false);
  }

  function speak(text, { lang = "auto", voiceURI = "", rate = 1, pitch = 1, volume = 1 } = {}) {
    cancel();
    const chunks = splitSpeechText(text);
    if (!chunks.length || !synth || typeof Utterance !== "function") return false;
    const id = generation;
    queue = chunks.slice();
    const monitorSynth = typeof synth.speaking === "boolean" && typeof synth.pending === "boolean";

    const scheduleWatchdog = (startedAt, deadlineMs) => {
      if (!monitorSynth) return;
      clearWatchdog();
      watchdog = setTimeout(() => {
        watchdog = null;
        if (id !== generation || !speaking) return;
        const timedOut = Date.now() - startedAt >= deadlineMs;
        if (timedOut) {
          try { synth.cancel?.(); } catch {}
          next();
        } else if (!synth.speaking && !synth.pending && !synth.paused) {
          next();
        } else {
          scheduleWatchdog(startedAt, deadlineMs);
        }
      }, watchdogMs);
    };

    const next = () => {
      clearWatchdog();
      if (id !== generation) return;
      const chunk = queue.shift();
      if (!chunk) { setSpeaking(false); return; }
      let utterance;
      try {
        utterance = new Utterance(chunk);
      } catch {
        setSpeaking(false);
        return;
      }
      utterance.lang = detectSpeechLanguage(chunk, lang);
      const voice = pickSpeechVoice(getVoices(), { lang: utterance.lang, voiceURI, text: chunk });
      if (voice) utterance.voice = voice;
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = volume;
      utterance.onend = () => { if (id === generation) next(); };
      utterance.onerror = () => { if (id === generation) next(); };
      onChunk(chunk);
      setSpeaking(true);
      try { synth.resume?.(); } catch {}
      try {
        synth.speak(utterance);
        const deadlineMs = typeof maxUtteranceMs === "number" ? maxUtteranceMs : Math.max(6000, chunk.length * 160);
        scheduleWatchdog(Date.now(), deadlineMs);
      } catch {
        clearWatchdog();
        setSpeaking(false);
      }
    };
    next();
    return true;
  }

  return Object.freeze({
    speak,
    cancel,
    isSpeaking: () => speaking,
    getQueue: () => queue.slice()
  });
}
