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

test("keeps compact Windows laptops classified as desktops", () => {
  const profile = createDeviceProfile({
    navigator: { userAgent: "Windows NT 10.0", maxTouchPoints: 0 },
    screen: { width: 1024, height: 768 }
  });
  assert.equal(profile.platform, "windows");
  assert.equal(profile.formFactor, "desktop");
  assert.ok(profile.roles.includes("orchestration"));
});

test("detects iPad as a tablet companion rather than a phone", () => {
  const profile = createDeviceProfile({
    navigator: { userAgent: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)", maxTouchPoints: 5 },
    screen: { width: 1024, height: 1366 }
  });
  assert.equal(profile.platform, "ios");
  assert.equal(profile.formFactor, "tablet");
  assert.deepEqual(profile.roles, ["companion", "workspace"]);
});

test("detects Android tablets without the Mobile user-agent token", () => {
  const profile = createDeviceProfile({
    navigator: { userAgent: "Mozilla/5.0 (Linux; Android 14; Tablet)", maxTouchPoints: 5 },
    screen: { width: 800, height: 1280 }
  });
  assert.equal(profile.platform, "android");
  assert.equal(profile.formFactor, "tablet");
  assert.deepEqual(profile.roles, ["companion", "workspace"]);
});
