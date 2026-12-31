import test from "node:test";
import assert from "node:assert/strict";
import { SHORTCUT_ITEMS, mountShortcutsModal } from "../src/ui/shortcuts-modal.js";

function makeFakeDocument() {
  const appended = [];
  function createElement(tag) {
    const listeners = new Map();
    return {
      tagName: tag.toUpperCase(),
      id: "",
      className: "",
      type: "",
      textContent: "",
      hidden: false,
      dataset: {},
      attrs: {},
      children: [],
      focused: false,
      setAttribute(k, v) { this.attrs[k] = v; },
      append(...nodes) { this.children.push(...nodes); },
      appendChild(node) { this.children.push(node); return node; },
      addEventListener(type, fn) { listeners.set(type, fn); },
      dispatch(type, event = {}) { listeners.get(type)?.(event); },
      focus() { this.focused = true; }
    };
  }
  return {
    createElement,
    body: {
      appendChild(node) { appended.push(node); return node; }
    },
    appended
  };
}

test("mountShortcutsModal creates an accessible closed dialog with all shortcuts", () => {
  const doc = makeFakeDocument();
  const modal = mountShortcutsModal({ documentRef: doc });
  assert.equal(doc.appended.length, 1);
  assert.equal(modal.isOpen(), false);
  assert.equal(modal.element.hidden, true);
  assert.equal(modal.element.attrs.role, "dialog");
  assert.equal(modal.element.attrs["aria-modal"], "true");

  const card = modal.element.children[0];
  const list = card.children[1];
  assert.equal(list.children.length, SHORTCUT_ITEMS.length);
  assert.ok(list.children.some(row => row.children[1].textContent === "Ctrl + Shift + O"));
});

test("mountShortcutsModal opens, toggles, and closes via close button or backdrop", () => {
  const doc = makeFakeDocument();
  const modal = mountShortcutsModal({ documentRef: doc });

  modal.toggle();
  assert.equal(modal.isOpen(), true);
  assert.equal(modal.element.hidden, false);
  assert.equal(modal.element.dataset.open, "true");

  const closeBtn = modal.element.children[0].children[0].children[1];
  closeBtn.dispatch("click");
  assert.equal(modal.isOpen(), false);
  assert.equal(modal.element.hidden, true);

  modal.setOpen(true);
  modal.element.dispatch("click", { target: modal.element });
  assert.equal(modal.isOpen(), false);
});
