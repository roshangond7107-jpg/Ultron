import test from "node:test";
import assert from "node:assert/strict";
import { publishRuntime } from "../src/runtime/publish-runtime.js";

function createWindow() {
  const events = [];
  return {
    events,
    CustomEvent: class CustomEvent {
      constructor(type, options = {}) { this.type = type; this.detail = options.detail; }
    },
    dispatchEvent(event) { events.push(event); return true; },
    console: { error() {} }
  };
}

test("publishes the runtime before attempting optional UI mounting", () => {
  const windowRef = createWindow();
  const runtime = Object.freeze({ version: "test-runtime" });
  let sawPublishedRuntime = false;
  const result = publishRuntime({
    windowRef,
    runtime,
    mount() { sawPublishedRuntime = windowRef.ULTRON === runtime; }
  });
  assert.equal(result, true);
  assert.equal(sawPublishedRuntime, true);
  assert.equal(windowRef.ULTRON, runtime);
  assert.equal(windowRef.events[0].type, "ultron:ready");
  assert.equal(windowRef.events[0].detail.version, "test-runtime");
});

test("a telemetry mount failure does not hide or replace the runtime API", () => {
  const windowRef = createWindow();
  const runtime = Object.freeze({ version: "test-runtime" });
  const result = publishRuntime({
    windowRef,
    runtime,
    mount() {
      assert.equal(windowRef.ULTRON, runtime);
      throw new Error("dashboard unavailable");
    }
  });
  assert.equal(result, true);
  assert.equal(windowRef.ULTRON, runtime);
  assert.deepEqual(windowRef.events.map(event => event.type), ["ultron:ready", "ultron:mount-error"]);
  assert.match(windowRef.events[1].detail.message, /dashboard unavailable/);
});

test("does not publish when a window or runtime is unavailable", () => {
  assert.equal(publishRuntime({ windowRef: null, runtime: {} }), false);
  assert.equal(publishRuntime({ windowRef: createWindow(), runtime: null }), false);
});

test("published runtime reference is immutable",()=>{const windowRef=createWindow();const runtime=Object.freeze({version:"immutable"});publishRuntime({windowRef,runtime});const descriptor=Object.getOwnPropertyDescriptor(windowRef,"ULTRON");assert.equal(descriptor.writable,false);assert.equal(descriptor.configurable,false);assert.throws(()=>{windowRef.ULTRON={version:"replacement"};},TypeError);});
