import test from "node:test";
import assert from "node:assert/strict";
import { detectCapabilities } from "../src/runtime/device-capabilities.js";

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
