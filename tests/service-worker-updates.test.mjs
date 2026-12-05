import test from "node:test";
import assert from "node:assert/strict";
import { installServiceWorkerUpdatePrompt } from "../src/runtime/service-worker-updates.js";

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.listeners = new Map();
    this.attributes = {};
    this.isConnected = false;
    this.textContent = "";
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, callback) { this.listeners.set(name, callback); }
  append(...children) {
    for (const child of children) {
      child.isConnected = true;
      this.children.push(child);
    }
  }
  remove() {
    this.isConnected = false;
    if (this.parent) this.parent.children = this.parent.children.filter(item => item !== this);
  }
  click() { this.listeners.get("click")?.(); }
}

function setup({ controlled = true, secure = true } = {}) {
  const serviceListeners = new Map();
  const documentListeners = new Map();
  const body = new FakeElement("body");
  const documentRef = {
    body,
    visibilityState: "visible",
    createElement: tag => {
      const element = new FakeElement(tag);
      element.parent = body;
      return element;
    },
    addEventListener: (name, callback) => documentListeners.set(name, callback),
    removeEventListener: name => documentListeners.delete(name)
  };
  let reloads = 0;
  let updates = 0;
  const registrationListeners = new Map();
  const serviceWorker = {
    controller: controlled ? {} : null,
    addEventListener: (name, callback) => serviceListeners.set(name, callback),
    removeEventListener: name => serviceListeners.delete(name),
    async register() {
      return {
        waiting: null,
        installing: null,
        addEventListener: (name, callback) => registrationListeners.set(name, callback),
        async update() { updates += 1; }
      };
    }
  };
  const windowRef = { isSecureContext: secure, location: { reload() { reloads += 1; } } };
  return {
    body, serviceListeners, documentListeners, registrationListeners,
    windowRef, serviceWorker, documentRef,
    get reloads() { return reloads; },
    get updates() { return updates; }
  };
}

test("an existing controlled page gets a user-confirmed update prompt", async () => {
  const env = setup();
  const dispose = installServiceWorkerUpdatePrompt({
    navigatorRef: { serviceWorker: env.serviceWorker },
    documentRef: env.documentRef,
    windowRef: env.windowRef
  });
  await new Promise(resolve => setImmediate(resolve));
  env.serviceListeners.get("controllerchange")();
  const panel = env.body.children.find(item => item.id === "oracle-update-banner");
  assert.ok(panel);
  assert.equal(panel.attributes.role, "status");
  assert.match(panel.children[0].textContent, /save any unsaved work/i);
  assert.equal(env.reloads, 0, "updates must never force an automatic reload");
  panel.children[2].click();
  assert.equal(env.body.children.length, 0, "Later should dismiss the banner temporarily");
  env.documentListeners.get("visibilitychange")();
  const reminder = env.body.children.find(item => item.id === "oracle-update-banner");
  assert.ok(reminder, "a postponed update should be offered again when the app becomes visible");
  reminder.children[1].click();
  assert.equal(env.reloads, 1, "reload happens only after the user chooses it");
  dispose();
});

test("first-time service-worker control does not show a false update prompt", async () => {
  const env = setup({ controlled: false });
  const dispose = installServiceWorkerUpdatePrompt({
    navigatorRef: { serviceWorker: env.serviceWorker },
    documentRef: env.documentRef,
    windowRef: env.windowRef
  });
  await new Promise(resolve => setImmediate(resolve));
  env.serviceWorker.controller = {};
  env.serviceListeners.get("controllerchange")();
  assert.equal(env.body.children.length, 0);
  dispose();
});

test("the update check runs when the app becomes visible", async () => {
  const env = setup();
  const dispose = installServiceWorkerUpdatePrompt({
    navigatorRef: { serviceWorker: env.serviceWorker },
    documentRef: env.documentRef,
    windowRef: env.windowRef
  });
  await new Promise(resolve => setImmediate(resolve));
  env.documentListeners.get("visibilitychange")();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(env.updates, 1);
  dispose();
});

test("unsupported or insecure contexts do not register a service worker", () => {
  const env = setup({ secure: false });
  const dispose = installServiceWorkerUpdatePrompt({
    navigatorRef: { serviceWorker: env.serviceWorker },
    documentRef: env.documentRef,
    windowRef: env.windowRef
  });
  assert.equal(env.serviceListeners.size, 0);
  dispose();
});
