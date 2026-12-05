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
  onChunk = () => {}
} = {}) {
  let queue = [];
  let generation = 0;
  let speaking = false;

  function setSpeaking(next) {
    if (speaking === next) return;
    speaking = next;
    onState(next ? "speaking" : "idle");
  }

  function cancel() {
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

    const next = () => {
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
      try { synth.speak(utterance); } catch { setSpeaking(false); }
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
