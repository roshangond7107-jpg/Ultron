import test from "node:test";
import assert from "node:assert/strict";
import { mountHeaderStatusOrb, normalizeOrbState } from "../src/ui/header-status-orb.js";

function makeFakeDoc() {
  const children = [];
  const brandCluster = {
    children,
    prepend(node) { children.unshift(node); },
    appendChild(node) { children.push(node); return node; }
  };
  return {
    brandCluster,
    getElementById() { return null; },
    querySelector(sel) {
      return sel === "header .brand-cluster" ? brandCluster : null;
    },
    createElement(tag) {
      const listeners = new Map();
      return {
        tagName: tag.toUpperCase(),
        id: "",
        type: "",
        className: "",
        title: "",
        dataset: {},
        attrs: {},
        children: [],
        setAttribute(k, v) { this.attrs[k] = v; },
        append(...nodes) { this.children.push(...nodes); },
        appendChild(node) { this.children.push(node); return node; },
        addEventListener(type, fn) { listeners.set(type, fn); },
        click() { listeners.get("click")?.(); }
      };
    }
  };
}

test("normalizeOrbState accepts valid states and falls back to idle", () => {
  assert.equal(normalizeOrbState("listening"), "listening");
  assert.equal(normalizeOrbState("SPEAKING"), "speaking");
  assert.equal(normalizeOrbState("unknown"), "idle");
});

test("mountHeaderStatusOrb mounts at left of brand cluster, updates state, and triggers click", () => {
  const doc = makeFakeDoc();
  let clicked = 0;
  const orb = mountHeaderStatusOrb({
    documentRef: doc,
    onClick: () => { clicked += 1; }
  });
  assert.ok(orb);
  assert.equal(doc.brandCluster.children[0].id, "ultronHeaderOrb");
  assert.equal(orb.element.dataset.state, "idle");

  orb.setState("listening");
  assert.equal(orb.element.dataset.state, "listening");
  assert.match(orb.element.title, /listening/i);

  orb.element.click();
  assert.equal(clicked, 1);
});
