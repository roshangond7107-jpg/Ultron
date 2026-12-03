import test from "node:test";
import assert from "node:assert/strict";
import { detectCapabilities } from "../src/runtime/device-capabilities.js";
import { runDiagnostics } from "../src/runtime/diagnostics.js";

test("capability detection is read-only and reports unsupported APIs", () => {
  const result = detectCapabilities({ navigator: {}, isSecureContext: false });
  assert.equal(result.secureContext, false);
  assert.equal(result.microphone, false);
  assert.equal(result.camera, false);
  assert.equal(result.geolocation, false);
  assert.equal(result.notifications, false);
  assert.equal(result.bluetooth, false);
});

test("capability detection recognises supported APIs without invoking them", () => {
  let called = false;
  const result = detectCapabilities({
    isSecureContext: true,
    navigator: {
      mediaDevices: { getUserMedia() { called = true; } },
      geolocation: {},
      bluetooth: {}
    },
    Notification: function Notification() {},
    SpeechRecognition: function SpeechRecognition() {}
  });
  assert.equal(result.secureContext, true);
  assert.equal(result.camera, true);
  assert.equal(result.microphone, true);
  assert.equal(result.geolocation, true);
  assert.equal(result.notifications, true);
  assert.equal(result.bluetooth, true);
  assert.equal(result.speechRecognition, true);
  assert.equal(called, false, "detection must not request device access");
});


test("runtime diagnostics checks storage availability without mutating user data", () => {
  const calls = [];
  const env = {
    localStorage: {
      getItem(key) { calls.push(["get", key]); return null; },
      setItem(key, value) { calls.push(["set", key, value]); },
      removeItem(key) { calls.push(["remove", key]); }
    },
    navigator: { onLine: true },
    document: { readyState: "complete" },
    isSecureContext: true
  };
  const result = runDiagnostics(env);
  assert.equal(result.storage, true);
  assert.deepEqual(calls, []);
});

test("runtime diagnostics handles unavailable and blocked storage", () => {
  assert.equal(runDiagnostics({ navigator: {} }).storage, false);
  const blocked = {};
  Object.defineProperty(blocked, "localStorage", { get() { throw new Error("blocked"); } });
  assert.equal(runDiagnostics(blocked).storage, false);
});
