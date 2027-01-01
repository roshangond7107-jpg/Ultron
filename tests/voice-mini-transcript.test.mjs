import test from "node:test";
import assert from "node:assert/strict";
import { mountVoiceMiniTranscript } from "../src/ui/voice-mini-transcript.js";

function makeFakeDoc() {
  const byId = new Map();
  function createElement(tag) {
    const listeners = new Map();
    const node = {
      tagName: tag.toUpperCase(),
      _id: "",
      get id() { return this._id; },
      set id(val) { this._id = String(val); if (val) byId.set(this._id, this); },
      className: "",
      type: "",
      textContent: "",
      hidden: false,
      dataset: {},
      attrs: {},
      children: [],
      setAttribute(k, v) { this.attrs[k] = String(v); },
      append(...nodes) { this.children.push(...nodes); },
      appendChild(child) { this.children.push(child); return child; },
      replaceChildren() { this.children = []; },
      addEventListener(type, fn) { listeners.set(type, fn); },
      click() { listeners.get("click")?.(); }
    };
    return node;
  }
  const body = createElement("body");
  return {
    body,
    createElement,
    getElementById: id => byId.get(id) || null
  };
}

test("voice mini-transcript stays hidden until a turn arrives, caps turns, and deduplicates consecutive matches", () => {
  const doc = makeFakeDoc();
  const bar = mountVoiceMiniTranscript({ documentRef: doc, maxTurns: 3 });
  assert.ok(bar);
  assert.equal(bar.isOpen(), false);
  assert.equal(bar.element.hidden, true);

  assert.equal(bar.recordTurn("user", "Hey ULTRON"), true);
  assert.equal(bar.recordTurn("user", "Hey ULTRON"), false);
  assert.equal(bar.isOpen(), true);
  assert.equal(bar.element.hidden, false);

  bar.recordTurn("assistant", "Online. What do you need?");
  bar.recordTurn("user", "Plan my day");
  bar.recordTurn("assistant", "You have zero tasks pending.");
  assert.equal(bar.getTurns().length, 3);
  assert.equal(bar.getTurns()[0].text, "Online. What do you need?");
});

test("voice mini-transcript clears and hides cleanly via controls", () => {
  const doc = makeFakeDoc();
  let cleared = 0;
  const bar = mountVoiceMiniTranscript({ documentRef: doc, onClear: () => { cleared += 1; } });

  bar.recordTurn("user", "Status check");
  const header = bar.element.children[0];
  const actions = header.children[1];
  const clearBtn = actions.children[0];
  const closeBtn = actions.children[1];

  clearBtn.click();
  assert.equal(bar.getTurns().length, 0);
  assert.equal(cleared, 1);

  closeBtn.click();
  assert.equal(bar.isOpen(), false);
  assert.equal(bar.element.hidden, true);
});
