import test from "node:test";
import assert from "node:assert/strict";
import { publishRuntimeBeforePanels, runtime } from "../src/runtime/boot.js";

class RuntimeEvent extends Event {
  constructor(type, options = {}) { super(type); this.detail = options.detail; }
}

test("runtime is published before an optional panel mounts and survives a mount failure", () => {
  const targetWindow = new EventTarget();
  targetWindow.CustomEvent = RuntimeEvent;
  const targetDocument = {
    readyState: "loading",
    addEventListener(type, callback, options) { this.listener = callback; this.options = options; }
  };
  const mountErrors = [];
  let mountSawRuntime = false;
  targetWindow.addEventListener("ultron:mount-error", event => mountErrors.push(event.detail.message));

  publishRuntimeBeforePanels(targetWindow, targetDocument, () => {
    mountSawRuntime = targetWindow.ULTRON === runtime;
    throw new Error("optional memory panel failed");
  });

  assert.equal(targetWindow.ULTRON, runtime, "the runtime API is available before DOMContentLoaded");
  assert.equal(targetDocument.options.once, true);
  targetDocument.listener();
  assert.equal(mountSawRuntime, true, "the panel sees the already-published runtime");
  assert.deepEqual(mountErrors, ["Optional runtime panels could not mount."]);
  assert.equal(targetWindow.ULTRON, runtime, "a panel failure does not remove the runtime API");
});
