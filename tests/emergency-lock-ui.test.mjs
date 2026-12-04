import test from "node:test";
import assert from "node:assert/strict";
import { mountEmergencyLockControl } from "../src/ui/emergency-lock-control.js";

class FakeElement {
  constructor(tagName) { this.tagName = tagName; this.children = []; this.dataset = {}; this.handlers = {}; this.disabled = false; this.textContent = ""; }
  setAttribute(name, value) { this[name] = value; }
  addEventListener(name, handler) { this.handlers[name] = handler; }
  append(...nodes) { this.children.push(...nodes); }
  querySelector(selector) { return selector === "[data-emergency-lock]" ? this.children.find(node => node.dataset.emergencyLock) || null : null; }
  click() { this.handlers.click?.(); }
}
const documentRef = { createElement: tagName => new FakeElement(tagName) };

test("emergency lock remains unchanged when its confirmation is declined", () => {
  const mount = new FakeElement("section");
  let lockCalls = 0;
  const button = mountEmergencyLockControl({
    mount, documentRef,
    runtime: { emergencyLock() { lockCalls++; return { locked: true, revokedSessions: 2 }; } },
    confirmAction: () => false
  });

  button.click();
  assert.equal(lockCalls, 0);
  assert.equal(button.disabled, false);
  assert.equal(mount.children[1].textContent, "");
});

test("confirmed emergency lock calls the runtime and reports revoked sessions", () => {
  const mount = new FakeElement("section");
  let lockCalls = 0;
  let prompt = "";
  const runtime = { emergencyLock() { lockCalls++; return { locked: true, revokedSessions: 3 }; } };
  const button = mountEmergencyLockControl({
    mount, documentRef, runtime,
    confirmAction: message => { prompt = message; return true; }
  });

  button.click();
  assert.match(prompt, /revokes active sessions/);
  assert.equal(lockCalls, 1);
  assert.equal(button.disabled, true);
  assert.equal(mount.children[1].textContent, "Emergency Lock active. 3 active session(s) revoked. Reload to start a new runtime session.");
  assert.equal(mountEmergencyLockControl({ mount, documentRef, runtime }), null, "the control mounts only once");
});
