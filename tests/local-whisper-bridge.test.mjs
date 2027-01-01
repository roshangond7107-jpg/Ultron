import test from "node:test";
import assert from "node:assert/strict";
import {
  isLoopbackHelperUrl,
  encodeWavPcm16,
  transcribeFileViaLocalHelper
} from "../src/app/local-whisper-bridge.js";

test("isLoopbackHelperUrl allows only loopback HTTP/HTTPS origins", () => {
  assert.equal(isLoopbackHelperUrl("http://127.0.0.1:4317"), true);
  assert.equal(isLoopbackHelperUrl("http://localhost:4317"), true);
  assert.equal(isLoopbackHelperUrl("https://evil.example.com"), false);
  assert.equal(isLoopbackHelperUrl("file:///C:/secret"), false);
});

test("encodeWavPcm16 builds a valid 16kHz mono RIFF/WAVE header and clamps samples", () => {
  const buf = encodeWavPcm16(new Float32Array([0, 2, -2, 0.5]), 16000);
  const view = new DataView(buf);
  const sig = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  assert.equal(sig, "RIFF");
  assert.equal(wave, "WAVE");
  assert.equal(view.getUint32(24, true), 16000);
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(buf.byteLength, 44 + 4 * 2);
  assert.equal(view.getInt16(46, true), 0x7fff);
  assert.equal(view.getInt16(48, true), -0x8000);
});

test("transcribeFileViaLocalHelper blocks non-loopback URLs and handles offline helper cleanly", async () => {
  const blocked = await transcribeFileViaLocalHelper({
    helperBaseUrl: "https://remote.example.com",
    filePath: "C:\\approved\\clip.wav"
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.error, "NON_LOOPBACK_BLOCKED");

  const offline = await transcribeFileViaLocalHelper({
    helperBaseUrl: "http://127.0.0.1:4317",
    filePath: "C:\\approved\\clip.wav",
    fetchFn: async () => { throw new Error("ECONNREFUSED"); }
  });
  assert.equal(offline.ok, false);
  assert.equal(offline.error, "HELPER_OFFLINE");

  const ok = await transcribeFileViaLocalHelper({
    helperBaseUrl: "http://127.0.0.1:4317",
    filePath: "C:\\approved\\clip.wav",
    token: "test-token",
    fetchFn: async () => ({
      ok: true,
      async json() { return { ok: true, text: "Hello ULTRON" }; }
    })
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.text, "Hello ULTRON");
});
