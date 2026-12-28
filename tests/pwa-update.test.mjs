import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { watchServiceWorkerUpdates } from "../src/runtime/pwa-update.js";
import { mountPwaUpdateBanner } from "../src/ui/pwa-update-banner.js";

function createFakeServiceWorker({ controller = {}, waiting = null } = {}) {
  const listeners = new Map();
  const regListeners = new Map();
  const registration = {
    waiting,
    installing: null,
    addEventListener(type, fn) { (regListeners.get(type) || regListeners.set(type, []).get(type)).push(fn); },
    removeEventListener(type, fn) {
      const list = regListeners.get(type) || [];
      regListeners.set(type, list.filter(item => item !== fn));
    },
    emit(type) { for (const fn of regListeners.get(type) || []) fn(); }
  };
  return {
    registration,
    serviceWorker: {
      controller,
      getRegistration: async () => registration,
      addEventListener(type, fn) { (listeners.get(type) || listeners.set(type, []).get(type)).push(fn); },
      removeEventListener(type, fn) {
        const list = listeners.get(type) || [];
        listeners.set(type, list.filter(item => item !== fn));
      },
      emit(type) { for (const fn of listeners.get(type) || []) fn(); }
    }
  };
}

test("ignores first-time install when no active controller exists", async () => {
  const { serviceWorker } = createFakeServiceWorker({ controller: null, waiting: { postMessage() {} } });
  let prompted = false;
  const watcher = watchServiceWorkerUpdates({
    serviceWorker,
    onUpdateReady: () => { prompted = true; }
  });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(prompted, false);
  watcher.stop();
});

test("prompts on updatefound and posts ORACLE_SKIP_WAITING before reloading", async () => {
  const posted = [];
  const { serviceWorker, registration } = createFakeServiceWorker({ controller: {} });
  let readyCallback = null;
  let reloaded = 0;

  const watcher = watchServiceWorkerUpdates({
    serviceWorker,
    onUpdateReady: (apply) => { readyCallback = apply; },
    onControllerChange: () => { reloaded += 1; }
  });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(readyCallback, null);

  const workerListeners = [];
  registration.installing = {
    state: "installing",
    postMessage: (msg) => posted.push(msg),
    addEventListener: (_t, fn) => workerListeners.push(fn),
    removeEventListener: () => {}
  };
  registration.emit("updatefound");
  registration.installing.state = "installed";
  for (const fn of workerListeners) fn();

  assert.equal(typeof readyCallback, "function");
  assert.equal(readyCallback(), true);
  assert.deepEqual(posted, [{ type: "ORACLE_SKIP_WAITING" }]);

  serviceWorker.emit("controllerchange");
  serviceWorker.emit("controllerchange");
  assert.equal(reloaded, 1);
  watcher.stop();
});

test("PWA update banner displays on waiting worker and supports update or dismiss", async () => {
  const prevDoc = globalThis.document;
  class FakeEl {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.dataset = {};
      this.attrs = {};
      this.handlers = {};
      this.hidden = false;
      this.disabled = false;
      this.textContent = "";
    }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    append(...nodes) { this.children.push(...nodes); }
    appendChild(node) { this.children.push(node); return node; }
    addEventListener(t, fn) { (this.handlers[t] ||= []).push(fn); }
    click() { for (const fn of this.handlers.click || []) fn(); }
    remove() {}
    querySelector() { return null; }
  }
  globalThis.document = { createElement: (tag) => new FakeEl(tag) };
  try {
    const posted = [];
    const waiting = { postMessage: (msg) => posted.push(msg) };
    const { serviceWorker } = createFakeServiceWorker({ controller: {}, waiting });
    let reloads = 0;
    const parent = new FakeEl("main");

    const handle = mountPwaUpdateBanner(parent, { serviceWorker, reload: () => { reloads += 1; } });
    await new Promise(resolve => setTimeout(resolve, 0));

    const banner = parent.children[0];
    assert.equal(banner.hidden, false);
    const [ _msg, updateBtn, dismissBtn ] = banner.children;

    dismissBtn.click();
    assert.equal(banner.hidden, true);

    banner.hidden = false;
    updateBtn.click();
    assert.equal(updateBtn.disabled, true);
    assert.deepEqual(posted, [{ type: "ORACLE_SKIP_WAITING" }]);
    serviceWorker.emit("controllerchange");
    assert.equal(reloads, 1);

    handle.destroy();
  } finally {
    globalThis.document = prevDoc;
  }
});

test("service worker waits for explicit ORACLE_SKIP_WAITING instead of skipping on install", async () => {
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(sw, /e\.data\.type === 'ORACLE_SKIP_WAITING'/);
  assert.doesNotMatch(sw, /install[\s\S]*skipWaiting/);
});

test("update banner respects the HTML hidden attribute over telemetry-controls display:grid", async () => {
  const futuristic = await readFile(new URL("../src/ui/futuristic.css", import.meta.url), "utf8");
  const themes = await readFile(new URL("../src/ui/shell/themes.css", import.meta.url), "utf8");
  assert.match(futuristic, /\.telemetry-controls\[hidden\][^{]*\{[^}]*display:\s*none/);
  assert.match(themes, /\[data-pwa-update-banner\]\[hidden\][^{]*\{[^}]*display:\s*none/);
});
