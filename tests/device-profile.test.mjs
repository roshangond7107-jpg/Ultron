import test from "node:test";
import assert from "node:assert/strict";
import { createDeviceProfile } from "../src/runtime/device-profile.js";

test("detects a Windows desktop without requesting permissions", () => {
  let requested = 0;
  const profile = createDeviceProfile({
    navigator: { userAgent: "Windows NT 10.0", maxTouchPoints: 0, mediaDevices: { getUserMedia: () => { requested++; } } },
    screen: { width: 1920, height: 1080 }, isSecureContext: true,
    Notification: { permission: "default", requestPermission: () => { requested++; } }
  });
  assert.equal(profile.platform, "windows");
  assert.equal(profile.formFactor, "desktop");
  assert.ok(profile.roles.includes("orchestration"));
  assert.equal(requested, 0);
});

test("detects Android mobile companion role and reports capabilities passively", () => {
  const profile = createDeviceProfile({
    navigator: { userAgent: "Mozilla/5.0 Android 14 Mobile", maxTouchPoints: 5 },
    screen: { width: 412, height: 915 }, isSecureContext: false
  });
  assert.equal(profile.platform, "android");
  assert.equal(profile.formFactor, "mobile");
  assert.deepEqual(profile.roles, ["companion", "capture", "notifications"]);
  assert.equal(profile.capabilities.camera, false);
});

test("unknown viewport does not get misclassified as a mobile device", () => {
  const profile = createDeviceProfile({});
  assert.equal(profile.platform, "unknown");
  assert.equal(profile.formFactor, "unknown");
  assert.deepEqual(profile.roles, ["workspace"]);
});
