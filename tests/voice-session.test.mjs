import test from "node:test";
import assert from "node:assert/strict";
import { createVoiceSession } from "../src/app/voice-session.js";

function mockRecognition() {
  const instances = [];
  class Recognition {
    constructor() { instances.push(this); this.lang = ""; }
    start() { this.started = true; this.onstart?.(); }
    abort() { this.aborted = true; this.onend?.(); }
  }
  return { Recognition, instances };
}

function mockMic(result = "granted") {
  const calls = [];
  const getUserMedia = async constraints => {
    calls.push(constraints);
    if (result === "denied") {
      const error = new Error("blocked");
      error.name = "NotAllowedError";
      throw error;
    }
    return { getTracks: () => [{ stop() {} }] };
  };
  return { getUserMedia, calls };
}

test("unsupported browsers fail cleanly without starting", async () => {
  const errors = [];
  const session = createVoiceSession({ Recognition: null, getUserMedia: null, onError: error => errors.push(error) });
  assert.equal(session.isSupported(), false);
  assert.equal(await session.start(), false);
  assert.equal(errors[0].reason, "unsupported");
  assert.equal(errors[0].fatal, true);
});

test("microphone permission is requested once and denial is reported", async () => {
  const { Recognition, instances } = mockRecognition();
  const mic = mockMic("denied");
  const errors = [];
  const session = createVoiceSession({ Recognition, getUserMedia: mic.getUserMedia, onError: error => errors.push(error) });

  assert.equal(await session.start(), false);
  assert.equal(mic.calls.length, 1);
  assert.deepEqual(mic.calls[0], { audio: true });
  assert.equal(instances.length, 0);
  assert.equal(errors[0].reason, "not-allowed");
  assert.equal(session.getState(), "idle");
});

test("a denied microphone permission is reported before requesting media", async () => {
  const { Recognition, instances } = mockRecognition();
  let mediaCalls = 0;
  const errors = [];
  const session = createVoiceSession({
    Recognition,
    getUserMedia: async () => { mediaCalls += 1; },
    queryPermission: async () => ({ state: "denied" }),
    onError: error => errors.push(error)
  });
  assert.equal(await session.start(), false);
  assert.equal(mediaCalls, 0);
  assert.equal(instances.length, 0);
  assert.equal(errors[0].reason, "not-allowed");
});

test("a permission query failure falls back to getUserMedia", async () => {
  const { Recognition } = mockRecognition();
  const session = createVoiceSession({
    Recognition,
    getUserMedia: mockMic().getUserMedia,
    queryPermission: async () => { throw new Error("unsupported"); }
  });
  assert.equal(await session.start(), true);
  assert.equal(session.getState(), "listening");
});

test("an already granted permission skips the media request", async () => {
  const { Recognition, instances } = mockRecognition();
  let mediaCalls = 0;
  const session = createVoiceSession({
    Recognition,
    getUserMedia: async () => { mediaCalls += 1; },
    queryPermission: async () => ({ state: "granted" })
  });
  assert.equal(await session.start(), true);
  assert.equal(mediaCalls, 0);
  assert.equal(instances.length, 1);
  assert.equal(session.getState(), "listening");
});

test("microphone permission timeouts are reported instead of hanging", async () => {
  const { Recognition } = mockRecognition();
  const errors = [];
  const session = createVoiceSession({
    Recognition,
    getUserMedia: () => new Promise(() => {}),
    permissionTimeout: 20,
    onError: error => errors.push(error)
  });
  assert.equal(await session.start(), false);
  assert.equal(errors[0].reason, "mic-timeout");
  assert.equal(errors[0].fatal, true);
  assert.equal(session.getState(), "idle");
});

test("granted permission starts recognition and emits interim and final text", async () => {
  const { Recognition, instances } = mockRecognition();
  const mic = mockMic();
  const states = [];
  const interim = [];
  const finals = [];
  const session = createVoiceSession({
    Recognition,
    getUserMedia: mic.getUserMedia,
    onState: state => states.push(state),
    onInterim: text => interim.push(text),
    onFinal: text => finals.push(text)
  });

  assert.equal(await session.start({ lang: "hi-IN" }), true);
  assert.equal(instances.length, 1);
  assert.equal(instances[0].lang, "hi-IN");
  assert.equal(instances[0].interimResults, true);
  assert.equal(session.getState(), "listening");
  assert.deepEqual(states, ["requesting", "listening"]);

  instances[0].onresult({
    resultIndex: 0,
    results: [
      { isFinal: false, 0: { transcript: "add " } },
      { isFinal: true, 0: { transcript: "task revise biology" } }
    ]
  });
  assert.deepEqual(interim, ["add"]);
  assert.deepEqual(finals, ["task revise biology"]);

  session.stop();
  assert.equal(session.getState(), "idle");
  assert.equal(instances[0].aborted, true);
});

test("continuous mode restarts after the browser ends a session", async () => {
  const { Recognition, instances } = mockRecognition();
  const timers = [];
  const session = createVoiceSession({
    Recognition,
    getUserMedia: mockMic().getUserMedia,
    setTimeoutFn: (fn, delay) => { timers.push({ fn, delay }); return timers.length; },
    clearTimeoutFn: () => {},
    permissionTimeout: 0,
    restartDelay: 10,
    maxRestartDelay: 40
  });

  await session.start({ continuous: true });
  instances[0].onend();
  assert.equal(session.getState(), "restarting");
  assert.equal(timers.length, 1);
  assert.equal(timers[0].delay, 10);

  timers[0].fn();
  assert.equal(instances.length, 2);
  assert.equal(session.getState(), "listening");

  instances[1].onend();
  assert.equal(timers.length, 2);
  assert.equal(timers[1].delay, 20);
});

test("cancel prevents continuous restart", async () => {
  const { Recognition, instances } = mockRecognition();
  const timers = [];
  const session = createVoiceSession({
    Recognition,
    getUserMedia: mockMic().getUserMedia,
    setTimeoutFn: fn => { timers.push(fn); return timers.length; },
    clearTimeoutFn: () => {},
    permissionTimeout: 0
  });

  await session.start({ continuous: true });
  session.cancel();
  assert.equal(timers.length, 0);
  assert.equal(session.getState(), "idle");
  assert.equal(instances[0].aborted, true);
});

test("restart attempts are capped and reported", async () => {
  const { Recognition, instances } = mockRecognition();
  const timers = [];
  const errors = [];
  const session = createVoiceSession({
    Recognition,
    getUserMedia: mockMic().getUserMedia,
    setTimeoutFn: fn => { timers.push(fn); return timers.length; },
    clearTimeoutFn: () => {},
    permissionTimeout: 0,
    maxRestarts: 2,
    onError: error => errors.push(error)
  });

  await session.start({ continuous: true });
  instances[0].onend();
  timers[0]();
  instances[1].onend();
  timers[1]();
  instances[2].onend();
  assert.equal(errors.at(-1).reason, "restart-limit");
  assert.equal(session.getState(), "idle");
});

test("changing language restarts an active recogniser", async () => {
  const { Recognition, instances } = mockRecognition();
  const session = createVoiceSession({ Recognition, getUserMedia: mockMic().getUserMedia });
  await session.start({ lang: "en-IN" });
  session.setLanguage("hi-IN");
  assert.equal(instances.length, 2);
  assert.equal(instances[1].lang, "hi-IN");
  assert.equal(session.getLanguage(), "hi-IN");
});

test("starting with a new language restarts an active recogniser", async () => {
  const { Recognition, instances } = mockRecognition();
  const session = createVoiceSession({ Recognition, getUserMedia: mockMic().getUserMedia });
  await session.start({ lang: "en-IN" });
  assert.equal(await session.start({ lang: "hi-IN" }), true);
  assert.equal(instances.length, 2);
  assert.equal(instances[1].lang, "hi-IN");
  assert.equal(session.getState(), "listening");
});

test("starting with continuous mode restarts an active recogniser", async () => {
  const { Recognition, instances } = mockRecognition();
  const session = createVoiceSession({ Recognition, getUserMedia: mockMic().getUserMedia });
  await session.start({ continuous: false });
  assert.equal(await session.start({ continuous: true }), true);
  assert.equal(instances.length, 2);
  assert.equal(instances[1].continuous, true);
  assert.equal(session.getState(), "listening");
});

test("a second start while permission is pending reuses the request", async () => {
  const { Recognition, instances } = mockRecognition();
  const calls = [];
  let resolveMedia;
  const session = createVoiceSession({
    Recognition,
    queryPermission: async () => ({ state: "prompt" }),
    getUserMedia: constraints => {
      calls.push(constraints);
      return new Promise(resolve => { resolveMedia = resolve; });
    }
  });
  const first = session.start();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(session.getState(), "requesting");
  assert.equal(await session.start({ lang: "hi-IN" }), true);
  assert.equal(calls.length, 1);
  resolveMedia({ getTracks: () => [{ stop() {} }] });
  assert.equal(await first, true);
  assert.equal(instances.length, 1);
  assert.equal(instances[0].lang, "hi-IN");
});

test("fatal recognition errors stop the session and are reported", async () => {
  const { Recognition, instances } = mockRecognition();
  const errors = [];
  const session = createVoiceSession({
    Recognition,
    getUserMedia: mockMic().getUserMedia,
    onError: error => errors.push(error)
  });
  await session.start();
  instances[0].onerror({ error: "not-allowed" });
  assert.equal(errors[0].reason, "not-allowed");
  assert.equal(errors[0].fatal, true);
  assert.equal(session.getState(), "idle");
});

test("no-speech and aborted errors keep the session usable", async () => {
  const { Recognition, instances } = mockRecognition();
  const errors = [];
  const session = createVoiceSession({
    Recognition,
    getUserMedia: mockMic().getUserMedia,
    onError: error => errors.push(error)
  });
  await session.start();
  instances[0].onerror({ error: "no-speech" });
  instances[0].onerror({ error: "aborted" });
  assert.equal(errors.length, 0);
  assert.equal(session.getState(), "listening");
});

test("a failing recogniser constructor is reported without throwing", async () => {
  const errors = [];
  class Broken { constructor() { throw new Error("nope"); } }
  const session = createVoiceSession({ Recognition: Broken, getUserMedia: mockMic().getUserMedia, onError: error => errors.push(error) });
  assert.equal(await session.start(), true);
  assert.equal(errors[0].reason, "start-failed");
  assert.equal(session.getState(), "idle");
});

test("destroy detaches callbacks and stops recognition", async () => {
  const { Recognition, instances } = mockRecognition();
  const session = createVoiceSession({ Recognition, getUserMedia: mockMic().getUserMedia });
  await session.start();
  session.destroy();
  assert.equal(instances[0].aborted, true);
  assert.equal(session.isActive(), false);
});
