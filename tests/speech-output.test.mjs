import test from "node:test";
import assert from "node:assert/strict";
import { createSpeechOutput } from "../src/app/speech-output.js";

function fakeSynth() {
  return {
    spoken: [],
    cancels: 0,
    speak(utterance) { this.spoken.push(utterance); },
    cancel() { this.cancels += 1; },
    resume() {}
  };
}

class FakeUtterance {
  constructor(text) { this.text = text; }
}

test("speech output speaks chunks in order and reports speaking state", () => {
  const synth = fakeSynth();
  const states = [];
  const chunks = [];
  const output = createSpeechOutput({
    synth,
    Utterance: FakeUtterance,
    getVoices: () => [{ voiceURI: "hi-1", lang: "hi-IN" }],
    onState: state => states.push(state),
    onChunk: chunk => chunks.push(chunk)
  });

  assert.equal(output.speak("One. Two.", { lang: "en-IN" }), true);
  assert.equal(synth.spoken.length, 1);
  assert.equal(synth.spoken[0].text, "One.");
  assert.equal(output.isSpeaking(), true);
  assert.deepEqual(chunks, ["One."]);

  synth.spoken[0].onend();
  assert.equal(synth.spoken.length, 2);
  assert.equal(synth.spoken[1].text, "Two.");

  synth.spoken[1].onend();
  assert.equal(output.isSpeaking(), false);
  assert.deepEqual(states, ["speaking", "idle"]);
});

test("a new reply cancels the previous queue and ignores stale callbacks", () => {
  const synth = fakeSynth();
  const output = createSpeechOutput({ synth, Utterance: FakeUtterance, getVoices: () => [] });

  output.speak("First sentence. Second sentence.", { lang: "en-IN" });
  const first = synth.spoken[0];
  output.speak("Replacement.", { lang: "en-IN" });

  assert.equal(synth.cancels >= 1, true);
  first.onend();
  assert.equal(synth.spoken.length, 2, "stale utterance must not enqueue another chunk");
  assert.equal(synth.spoken[1].text, "Replacement.");
});

test("cancel stops speech and clears the queue", () => {
  const synth = fakeSynth();
  const output = createSpeechOutput({ synth, Utterance: FakeUtterance, getVoices: () => [] });
  output.speak("A. B. C.", { lang: "en-IN" });
  output.cancel();
  assert.equal(output.isSpeaking(), false);
  assert.deepEqual(output.getQueue(), []);
  synth.spoken[0].onend();
  assert.equal(synth.spoken.length, 1);
});

test("speech output degrades safely without a synthesiser", () => {
  const output = createSpeechOutput({ synth: null, Utterance: null, getVoices: () => [] });
  assert.equal(output.speak("Hello"), false);
  assert.equal(output.isSpeaking(), false);
  output.cancel();
});

test("utterance construction failures do not throw", () => {
  const synth = fakeSynth();
  const output = createSpeechOutput({
    synth,
    Utterance: class { constructor() { throw new Error("blocked"); } },
    getVoices: () => []
  });
  assert.equal(output.speak("Hello"), true);
  assert.equal(output.isSpeaking(), false);
});

async function waitUntil(predicate, timeoutMs = 400) {
  const deadline = Date.now() + timeoutMs;
  while (!predicate() && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 5));
  }
}

test("speech output clears stuck speaking state when synthesis finishes without onend", async () => {
  const states = [];
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    speak() {},
    cancel() {},
    resume() {}
  };
  const output = createSpeechOutput({
    synth,
    Utterance: FakeUtterance,
    getVoices: () => [],
    onState: state => states.push(state),
    watchdogMs: 15,
    maxUtteranceMs: 30
  });
  assert.equal(output.speak("Hello."), true);
  assert.equal(output.isSpeaking(), true);
  await waitUntil(() => !output.isSpeaking());
  assert.equal(output.isSpeaking(), false);
  assert.deepEqual(states, ["speaking", "idle"]);
});

test("speech output enforces a safety deadline when a browser synth stalls with speaking=true", async () => {
  const states = [];
  let canceled = 0;
  const synth = {
    speaking: true,
    pending: false,
    paused: false,
    speak() {},
    cancel() { canceled++; },
    resume() {}
  };
  const output = createSpeechOutput({
    synth,
    Utterance: FakeUtterance,
    getVoices: () => [],
    onState: state => states.push(state),
    watchdogMs: 10,
    maxUtteranceMs: 20
  });
  assert.equal(output.speak("Stalled utterance."), true);
  await waitUntil(() => !output.isSpeaking());
  assert.equal(output.isSpeaking(), false);
  assert.ok(canceled >= 2, "cancel should reset a stalled browser synthesiser");
  assert.deepEqual(states, ["speaking", "idle"]);
});


test("watchdog cancellation cannot advance the speech queue twice", async () => {
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    spoken: [],
    speak(utterance) {
      this.current = utterance;
      this.spoken.push(utterance);
      this.speaking = true;
    },
    cancel() {
      this.speaking = false;
      this.pending = false;
      this.current?.onerror?.();
    },
    resume() {}
  };
  const output = createSpeechOutput({
    synth,
    Utterance: FakeUtterance,
    getVoices: () => [],
    watchdogMs: 10,
    maxUtteranceMs: 40
  });

  output.speak("First sentence. Second sentence. Third sentence.");
  await waitUntil(() => synth.spoken.length >= 2);

  assert.equal(synth.spoken.length, 2, "a timeout for the first utterance must not skip the second chunk");
  assert.equal(synth.spoken[1].text, "Second sentence.");
  synth.spoken[1].onend();
  assert.equal(synth.spoken[2].text, "Third sentence.");
});
