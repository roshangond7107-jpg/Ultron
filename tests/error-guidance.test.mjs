import test from "node:test";
import assert from "node:assert/strict";
import { resolveErrorGuidance, renderErrorGuidanceCard } from "../src/ui/error-guidance.js";
import { ACTION_ERROR_CODES } from "../agents/windows/src/actions/action-error.js";

function fakeDom() {
  class Node {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.dataset = {};
      this.attrs = {};
      this.handlers = {};
      this.textContent = "";
      this.className = "";
      this.removed = false;
    }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); }
    click() { for (const fn of this.handlers.click || []) fn(); }
    append(...nodes) { this.children.push(...nodes); }
    remove() { this.removed = true; }
    collect(out = []) { out.push(this); for (const c of this.children) c.collect?.(out); return out; }
  }
  return { createElement: tag => new Node(tag) };
}

test("B-009 covers every A-027 action error code with safe messages and never leaks raw internal errors", () => {
  for (const code of ACTION_ERROR_CODES) {
    const info = resolveErrorGuidance({ code, message: "secret C:\\Users\\Owner\\token=123456" });
    assert.equal(info.code, code);
    assert.ok(info.message.length > 5);
    assert.ok(info.suggestion.length > 10);
    assert.doesNotMatch(info.message + info.suggestion, /token=123456|C:\\Users/);
  }
  assert.equal(resolveErrorGuidance("provider-not-configured").code, "PROVIDER_NOT_CONFIGURED");
  assert.equal(resolveErrorGuidance("ENOENT").code, "NOT_FOUND");
  assert.equal(resolveErrorGuidance("something-weird").code, "UNKNOWN");
});

test("B-009 renders accessible alert card with retry, suggested action, and dismiss controls", () => {
  const dom = fakeDom();
  const calls = [];
  const card = renderErrorGuidanceCard({ code: "NETWORK" }, {
    documentRef: dom,
    onRetry: info => calls.push(["retry", info.code]),
    onAction: info => calls.push(["action", info.actionCommand]),
    onDismiss: info => calls.push(["dismiss", info.code])
  });
  assert.equal(card.getAttribute("role"), "alert");
  assert.equal(card.dataset.errorCode, "NETWORK");
  const buttons = card.collect().filter(n => n.tagName === "BUTTON");
  assert.deepEqual(buttons.map(b => b.textContent), ["Try again", "Go online", "Dismiss"]);
  buttons[0].click();
  buttons[1].click();
  buttons[2].click();
  assert.deepEqual(calls, [["retry", "NETWORK"], ["action", "go online"], ["dismiss", "NETWORK"]]);
  assert.equal(card.removed, true);
});
