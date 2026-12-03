import test from "node:test";
import assert from "node:assert/strict";
import { runDiagnostics } from "../src/runtime/diagnostics.js";

test("diagnostics report capabilities without requesting permissions", () => {
  let permissionCalls = 0;
  const env = {
    isSecureContext: true,
    navigator: { onLine: true, mediaDevices: { getUserMedia() { permissionCalls++; } } },
    document: { readyState: "complete" },
    localStorage: { setItem() {}, getItem: () => "1", removeItem() {} },
    Notification: function Notification() {}
  };
  const result = runDiagnostics(env);
  assert.equal(result.secureContext, true);
  assert.equal(result.storage, true);
  assert.equal(result.cameraApi, true);
  assert.equal(permissionCalls, 0);
});
