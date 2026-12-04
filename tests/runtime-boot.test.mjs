import test from "node:test";
import assert from "node:assert/strict";
import { runtime } from "../src/runtime/boot.js";

test("runtime boot module loads and exposes its allow-listed tools", () => {
  assert.equal(runtime.version, "0.8.0");
  const names = runtime.listTools().map(tool => tool.name);
  assert.deepEqual(names, [
    "runtime.capabilities",
    "device.camera-frame",
    "device.notification-permission"
  ]);
});
