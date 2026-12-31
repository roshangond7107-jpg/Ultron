import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
  LOCAL_STT_PROFILES,
  computeFrameRms,
  createLocalSttAdapter,
  createLocalTtsTurnController,
  createLocalWakeWordDetector,
  createMicPrivacyController
} from "../agents/windows/src/voice/local-voice-pipeline.js";
import { createActionDispatcher } from "../agents/windows/src/actions/dispatcher.js";
import { createWindowsCommandHandlers } from "../agents/windows/src/adapter.js";
import { createApprovalManager, loadActionLevels } from "../agents/windows/src/security/approval-manager.js";

test("W-003 local wake-word detector matches phrases, strips prefix, enforces cooldown, and disables cleanly", () => {
  let now = 1000;
  const detector = createLocalWakeWordDetector({
    phrases: ["oracle", "hey oracle", "hey ultron"],
    cooldownMs: 1500,
    now: () => now
  });

  const hit = detector.evaluateTranscript("Hey Oracle, add task revise chemistry");
  assert.equal(hit.detected, true);
  assert.equal(hit.phrase, "hey oracle");
  assert.equal(hit.command, "add task revise chemistry");

  // Cooldown prevents accidental double trigger.
  now = 1800;
  assert.equal(detector.evaluateTranscript("hey oracle hello").reason, "cooldown");

  // After cooldown passes, another wake phrase triggers.
  now = 3000;
  const second = detector.evaluateTranscript("hey ultron status");
  assert.equal(second.detected, true);
  assert.equal(second.command, "status");

  // Non-matching words are ignored.
  now = 6000;
  assert.equal(detector.evaluateTranscript("oracles speak").detected, false);

  // Disabling suppresses triggers immediately.
  detector.setEnabled(false);
  assert.equal(detector.evaluateTranscript("hey oracle help").reason, "disabled");
});

test("W-004 mic privacy controller gates listening, runs local RMS VAD, stops on silence/max duration, and respects lock", () => {
  let now = 0;
  const states = [];
  const mic = createMicPrivacyController({
    granted: false,
    vadThreshold: 0.05,
    silenceMs: 1000,
    maxRecordMs: 5000,
    now: () => now,
    onState: s => states.push(s.state)
  });

  assert.equal(mic.startListening().state, "denied");
  assert.equal(mic.setGranted(true).state, "idle");

  // Muted mic ignores frames.
  mic.setMuted(true);
  assert.equal(mic.startListening().state, "muted");
  mic.setMuted(false);

  // Passive listening transitions to recording on speech frame.
  assert.equal(mic.startListening({ wakeTriggered: false }).state, "listening");
  assert.equal(computeFrameRms([0, 0, 0]), 0);
  const quiet = mic.processAudioFrame([0.001, -0.001]);
  assert.equal(quiet.action, "waiting");

  now = 200;
  const loud = mic.processAudioFrame([0.2, -0.2, 0.2, -0.2]);
  assert.equal(loud.speech, true);
  assert.equal(loud.action, "started-recording");

  // Silence auto-stops recording after silenceMs.
  now = 1250;
  const endSilence = mic.processAudioFrame([0, 0, 0]);
  assert.equal(endSilence.action, "finalize-silence");
  assert.equal(mic.getState().state, "processing");

  // Max-duration cap prevents unbounded recording.
  now = 2000;
  mic.startListening({ wakeTriggered: true });
  now = 7100;
  const endMax = mic.processAudioFrame([0.3, -0.3]);
  assert.equal(endMax.action, "finalize-max-duration");

  // Emergency lock blocks everything until unlocked.
  assert.equal(mic.lock().state, "locked");
  assert.equal(mic.startListening().state, "locked");
  assert.equal(mic.processAudioFrame([0.5]).action, "ignored");
  assert.equal(mic.unlock().state, "idle");
  assert.ok(states.includes("locked"));
});

test("W-003/W-004 default wake word includes 'wake' and adaptive noise floor suppresses steady background hum", () => {
  const detector = createLocalWakeWordDetector({ cooldownMs: 500 });
  const hit = detector.evaluateTranscript("Wake, open study hub");
  assert.equal(hit.detected, true);
  assert.equal(hit.phrase, "wake");
  assert.equal(hit.command, "open study hub");

  const mic = createMicPrivacyController({
    granted: true,
    vadThreshold: 0.02,
    adaptiveNoiseFloor: true,
    noiseFloorAlpha: 0.5,
    noiseMultiplier: 2.5
  });
  mic.startListening({ wakeTriggered: false });
  // Low steady fan hum raises the adaptive threshold above static vadThreshold.
  const hum1 = mic.processAudioFrame([0.018, -0.018]);
  assert.equal(hum1.speech, false);
  assert.ok(hum1.noiseFloor > 0);
  // A modest bump still below noiseFloor * 2.5 does not falsely trigger recording.
  const bump = mic.processAudioFrame([0.03, -0.03]);
  assert.equal(bump.speech, false);
  assert.ok(bump.effectiveThreshold > 0.02);
  // Clear speech well above the noise floor starts recording cleanly.
  const voice = mic.processAudioFrame([0.18, -0.18]);
  assert.equal(voice.speech, true);
  assert.equal(voice.action, "started-recording");
});

test("W-005 local STT adapter exposes offline catalog and falls back cleanly to typed input", async () => {
  assert.ok(LOCAL_STT_PROFILES.every(p => p.offline === true));
  assert.ok(LOCAL_STT_PROFILES.some(p => p.id === "whisper.cpp-tiny" && p.languages.includes("hinglish")));

  // Without installed local engine, typed fallback succeeds honestly.
  const fallbackOnly = createLocalSttAdapter({ engineId: "typed-fallback", language: "hinglish" });
  const typed = await fallbackOnly.transcribe(null, { typedFallback: "mera din plan karo" });
  assert.equal(typed.ok, true);
  assert.equal(typed.usedFallback, true);
  assert.equal(typed.text, "mera din plan karo");

  const empty = await fallbackOnly.transcribe(null);
  assert.equal(empty.ok, false);
  assert.match(empty.message, /type your command/i);

  // Installed local engine takes priority; errors fall back safely.
  const working = createLocalSttAdapter({
    engineId: "whisper.cpp-base",
    language: "hi",
    transcribeFn: async (_audio, opts) => ({ text: `heard:${opts.language}` })
  });
  const ok = await working.transcribe(new Uint8Array([1, 2]));
  assert.equal(ok.usedFallback, false);
  assert.equal(ok.text, "heard:hi");

  const broken = createLocalSttAdapter({
    engineId: "whisper.cpp-base",
    transcribeFn: async () => { throw new Error("raw crash"); }
  });
  const recovered = await broken.transcribe(null, { typedFallback: "help" });
  assert.equal(recovered.ok, true);
  assert.equal(recovered.usedFallback, true);
  assert.equal(recovered.text, "help");
});

test("W-006 local TTS turn controller queues utterances and interrupts cleanly on barge-in", async () => {
  const spoken = [];
  let stopCalls = 0;
  let releaseFirst;
  const tts = createLocalTtsTurnController({
    speakFn: (text, { isCancelled }) => new Promise(resolve => {
      spoken.push({ text, cancelled: isCancelled });
      if (text === "First reply") releaseFirst = resolve;
      else resolve();
    }),
    stopFn: () => { stopCalls++; }
  });

  const p1 = tts.enqueue("First reply", { language: "en" });
  const p2 = tts.enqueue("Second reply", { language: "hinglish" });
  assert.equal(tts.getState().active, true);
  assert.equal(tts.getState().queued, 1);

  const inter = tts.interrupt("barge-in");
  assert.equal(inter.interrupted, true);
  assert.equal(inter.dropped, 1);
  assert.equal(stopCalls, 1);
  assert.equal(spoken[0].cancelled(), true);

  // Late resolution of cancelled utterance must not throw or corrupt queue.
  releaseFirst();
  const r2 = await p2;
  assert.equal(r2.outcome, "interrupted");
  assert.equal(tts.getState().active, false);
  assert.equal(tts.getState().queued, 0);

  // New turn works cleanly after interruption.
  const p3 = await tts.enqueue("Fresh turn");
  assert.equal(p3.ok, true);
  assert.equal(p3.outcome, "done");
  void p1;
});

test("W-003..W-006 dispatcher, capability broker, adapter, and approval manager enforce policy for local voice", async () => {
  let stopped = false;
  const spoken = [];
  let interruptCalls = 0;
  const dispatcher = createActionDispatcher({
    isEmergencyStopped: async () => stopped,
    voicePipelineOptions: {
      mic: { granted: true },
      tts: {
        speakFn: async text => { spoken.push(text); },
        stopFn: () => { interruptCalls++; }
      }
    }
  });
  const handlers = createWindowsCommandHandlers(dispatcher);
  assert.equal(typeof handlers["windows.localVoiceStatus"], "function");
  assert.equal(typeof handlers["windows.localVoiceControl"], "function");

  const levels = await loadActionLevels({
    path: fileURLToPath(new URL("../agents/windows/approval-levels.example.json", import.meta.url))
  });
  assert.equal(levels.localVoiceStatus, "ask");
  assert.equal(levels.localVoiceControl, "ask");

  const approvalManager = createApprovalManager({
    levels,
    cancelWindowMs: 0,
    dispatch: (action, args) => dispatcher.dispatch(action, args)
  });

  const statusBefore = await dispatcher.dispatch("localVoiceStatus", {});
  assert.equal(statusBefore.wake.enabled, true);
  assert.equal(statusBefore.mic.muted, false);

  await assert.rejects(
    dispatcher.dispatch("localVoiceControl", { command: "muteMic", approved: false }),
    { code: "NOT_ALLOWED" }
  );

  const pendingMute = await approvalManager.submit("localVoiceControl", { command: "muteMic" });
  assert.equal(pendingMute.approvalRequired, true);
  assert.match(pendingMute.readBack, /muteMic/);
  const muted = await approvalManager.approve(pendingMute.id);
  assert.equal(muted.result.status.mic.muted, true);

  const unmuted = await dispatcher.dispatch("localVoiceControl", { command: "unmuteMic", approved: true });
  assert.equal(unmuted.status.mic.muted, false);

  const wake = await dispatcher.dispatch("localVoiceControl", {
    command: "evaluateWake",
    transcript: "Hey Oracle, my tasks",
    approved: true
  });
  assert.equal(wake.evaluation.detected, true);
  assert.equal(wake.evaluation.command, "my tasks");

  const speak = await dispatcher.dispatch("localVoiceControl", {
    command: "speakLocal",
    text: "Local test reply",
    approved: true
  });
  assert.equal(speak.spoken.outcome, "done");
  assert.deepEqual(spoken, ["Local test reply"]);

  await dispatcher.dispatch("localVoiceControl", { command: "bargeIn", approved: true });
  assert.equal(interruptCalls, 1);

  await assert.rejects(
    dispatcher.dispatch("localVoiceControl", { command: "unknownCmd", approved: true }),
    { code: "NOT_ALLOWED" }
  );

  dispatcher.broker.revokeScope("voice");
  await assert.rejects(dispatcher.dispatch("localVoiceStatus", {}), { code: "BLOCKED" });
  dispatcher.broker.restoreScope("voice");

  stopped = true;
  await assert.rejects(
    dispatcher.dispatch("localVoiceControl", { command: "muteMic", approved: true }),
    { code: "BLOCKED" }
  );
});
