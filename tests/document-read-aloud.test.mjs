import test from "node:test";
import assert from "node:assert/strict";
import { createDocumentReadAloud } from "../src/study/document-read-aloud.js";

function createFakeSpeech() {
  const utterances = [];
  let paused = false;
  let cancelled = 0;

  class FakeUtterance {
    constructor(text) {
      this.text = text;
      this.lang = "";
      this.voice = null;
      this.rate = 1;
      this.pitch = 1;
      this.volume = 1;
      this.onend = null;
      this.onerror = null;
    }
  }

  const synth = {
    getVoices: () => [],
    speak(utterance) {
      utterances.push(utterance);
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
    cancel() {
      cancelled += 1;
      paused = false;
    }
  };

  return {
    synth,
    Utterance: FakeUtterance,
    utterances,
    isPaused: () => paused,
    cancelCount: () => cancelled
  };
}

test("read-aloud prefers selected text when at least 2 characters are selected", () => {
  const fake = createFakeSpeech();
  const controller = createDocumentReadAloud({ synth: fake.synth, Utterance: fake.Utterance });

  const result = controller.start({
    text: "Full document text should not be spoken here.",
    selectedText: "Selected passage.",
    rate: 1.25
  });

  assert.equal(result.ok, true);
  assert.equal(result.state.source, "selection");
  assert.equal(result.state.rate, 1.25);
  assert.equal(fake.utterances.length, 1);
  assert.equal(fake.utterances[0].text, "Selected passage.");
  assert.equal(fake.utterances[0].rate, 1.25);
});

test("read-aloud tracks chunk progress and returns to idle when finished", () => {
  const fake = createFakeSpeech();
  const controller = createDocumentReadAloud({ synth: fake.synth, Utterance: fake.Utterance });
  const states = [];
  const unsubscribe = controller.subscribe((snap) => states.push(snap));

  const longText = "Sentence one explains the topic clearly. ".repeat(12);
  const result = controller.start({ text: longText });

  assert.equal(result.ok, true);
  assert.equal(result.state.source, "document");
  assert.ok(result.state.totalChunks >= 2, "expected multiple chunks");
  assert.equal(controller.getState().chunkIndex, 1);

  while (fake.utterances.length > 0 && controller.getState().state !== "idle") {
    const current = fake.utterances[fake.utterances.length - 1];
    current.onend?.();
  }

  assert.equal(controller.getState().state, "idle");
  assert.equal(controller.getState().chunkIndex, 0);
  assert.ok(states.some((s) => s.state === "speaking" && s.chunkIndex >= 2));
  unsubscribe();
});

test("read-aloud supports pause, resume, and stop transitions", () => {
  const fake = createFakeSpeech();
  const controller = createDocumentReadAloud({ synth: fake.synth, Utterance: fake.Utterance });

  assert.equal(controller.pause(), false);
  assert.equal(controller.resume(), false);

  controller.start({ text: "Reading this paragraph aloud." });
  assert.equal(controller.getState().state, "speaking");

  assert.equal(controller.pause(), true);
  assert.equal(fake.isPaused(), true);
  assert.equal(controller.getState().state, "paused");

  assert.equal(controller.resume(), true);
  assert.equal(fake.isPaused(), false);
  assert.equal(controller.getState().state, "speaking");

  controller.stop();
  assert.equal(controller.getState().state, "idle");
  assert.ok(fake.cancelCount() >= 1);
});

test("read-aloud clamps speed, bounds oversized text, and fails cleanly when unavailable", () => {
  const fake = createFakeSpeech();
  const controller = createDocumentReadAloud({
    synth: fake.synth,
    Utterance: fake.Utterance,
    maxChars: 50
  });

  assert.equal(controller.setRate(99), 2);
  assert.equal(controller.setRate(0.1), 0.5);

  const empty = controller.start({ text: "   " });
  assert.equal(empty.ok, false);
  assert.equal(empty.reason, "empty");

  const bounded = controller.start({ text: "A".repeat(120), rate: 1.5 });
  assert.equal(bounded.ok, true);
  assert.equal(bounded.state.truncated, true);
  assert.equal(bounded.state.rate, 1.5);
  assert.equal(fake.utterances[0].text.length, 50);

  const unavailable = createDocumentReadAloud({ synth: null, Utterance: null });
  const failed = unavailable.start({ text: "Hello world." });
  assert.equal(failed.ok, false);
  assert.equal(failed.reason, "unavailable");
});
