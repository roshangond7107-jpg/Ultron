import test from "node:test";
import assert from "node:assert/strict";
import { computeCoreVisualParams, mountLivingIntelligenceCore } from "../src/ui/shell/intelligence-core.js";
import { NAV_RAIL_ITEMS, createNavigationRail } from "../src/ui/shell/nav-rail.js";
import { countLocalStudyRecords, mountRealStatusLayer } from "../src/ui/shell/status-layer.js";

function createFakeDom({ hidden = false, reducedMotion = false, hasCanvasCtx = true } = {}) {
  const byId = new Map();
  const docListeners = new Map();

  class FakeEl {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.parentNode = null;
      this.dataset = {};
      this.attrs = {};
      this.handlers = {};
      this.textContent = "";
      this._className = "";
      this._classes = new Set();
      this._id = "";
      this.width = 0;
      this.height = 0;
      const self = this;
      this.classList = {
        add(...names) { names.forEach(n => self._classes.add(n)); },
        remove(...names) { names.forEach(n => self._classes.delete(n)); },
        toggle(name, force) {
          const on = force === undefined ? !self._classes.has(name) : Boolean(force);
          if (on) self._classes.add(name);
          else self._classes.delete(name);
          return on;
        },
        contains(name) { return self._classes.has(name); }
      };
    }
    set className(val) {
      this._className = String(val);
      this._classes = new Set(this._className.split(/\s+/).filter(Boolean));
    }
    get className() {
      return [...this._classes].join(" ");
    }
    set id(val) {
      this._id = String(val);
      if (this._id) byId.set(this._id, this);
    }
    get id() { return this._id; }
    setAttribute(name, val) { this.attrs[name] = String(val); }
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; }
    addEventListener(name, fn) { (this.handlers[name] ||= []).push(fn); }
    click() { for (const fn of this.handlers.click || []) fn({ currentTarget: this, target: this }); }
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        n.parentNode = this;
        this.children.push(n);
      }
    }
    prepend(...nodes) {
      for (let i = nodes.length - 1; i >= 0; i--) {
        nodes[i].parentNode = this;
        this.children.unshift(nodes[i]);
      }
    }
    insertBefore(node, ref) {
      node.parentNode = this;
      const idx = this.children.indexOf(ref);
      if (idx >= 0) this.children.splice(idx, 0, node);
      else this.children.push(node);
    }
    remove() {
      if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this);
      if (this._id && byId.get(this._id) === this) byId.delete(this._id);
    }
    querySelector(sel) {
      if (sel.startsWith("#")) return this.children.find(c => c.id === sel.slice(1)) || byId.get(sel.slice(1)) || null;
      return null;
    }
    querySelectorAll() { return []; }
    getContext(kind) {
      if (!hasCanvasCtx || kind !== "2d") return null;
      return {
        clearRect() {}, beginPath() {}, stroke() {}, fill() {}, arc() {}, moveTo() {}, lineTo() {}, closePath() {}
      };
    }
  }

  const documentElement = new FakeEl("html");
  documentElement.dataset.assistantMode = "oracle";
  const body = new FakeEl("body");
  const documentRef = {
    hidden,
    documentElement,
    body,
    createElement: tag => new FakeEl(tag),
    getElementById: id => byId.get(id) || null,
    addEventListener: (name, fn) => { (docListeners.get(name) || docListeners.set(name, []).get(name)).push(fn); },
    removeEventListener: (name, fn) => {
      const list = docListeners.get(name);
      if (list) docListeners.set(name, list.filter(f => f !== fn));
    },
    emit(name) {
      for (const fn of docListeners.get(name) || []) fn();
    }
  };
  const windowRef = {
    innerWidth: 1280,
    innerHeight: 800,
    matchMedia: () => ({ matches: reducedMotion })
  };
  return { documentRef, windowRef };
}

test("computeCoreVisualParams differentiates ORACLE cyan vs ULTRON crimson and real states", () => {
  const oracleIdle = computeCoreVisualParams({ state: "idle", mode: "oracle", idlePreset: "ambient" });
  const ultronThink = computeCoreVisualParams({ state: "thinking", mode: "ultron", idlePreset: "reactor" });
  const locked = computeCoreVisualParams({ state: "locked", mode: "oracle" });

  assert.notEqual(oracleIdle.palette.primary, ultronThink.palette.primary);
  assert.ok(ultronThink.rotationSpeed > oracleIdle.rotationSpeed);
  assert.equal(locked.rotationSpeed, 0);
  assert.equal(locked.pulseAmplitude, 0);
});

test("Living Intelligence Core pauses animation when hidden, under reduced-motion, or in low-power mode and falls back cleanly without 2D context", () => {
  let nextId = 1;
  const activeFrames = new Set();
  const { documentRef, windowRef } = createFakeDom();
  const core = mountLivingIntelligenceCore({
    documentRef,
    windowRef,
    requestFrame: () => {
      const id = nextId++;
      activeFrames.add(id);
      return id;
    },
    cancelFrame: id => activeFrames.delete(id)
  });

  assert.equal(core.isAnimating(), true);
  assert.equal(activeFrames.size, 1);

  documentRef.hidden = true;
  documentRef.emit("visibilitychange");
  assert.equal(core.isAnimating(), false);
  assert.equal(activeFrames.size, 0);

  documentRef.hidden = false;
  documentRef.emit("visibilitychange");
  assert.equal(core.isAnimating(), true);

  core.setLowPower(true);
  assert.equal(core.isAnimating(), false);
  assert.equal(documentRef.documentElement.classList.contains("low-power-ui"), true);

  core.setState("speaking");
  assert.equal(core.getVisualState().waveformAmplitude > 0, true);
  core.destroy();

  const reduced = createFakeDom({ reducedMotion: true });
  const reducedCore = mountLivingIntelligenceCore({
    documentRef: reduced.documentRef,
    windowRef: reduced.windowRef,
    requestFrame: () => 99,
    cancelFrame: () => {}
  });
  assert.equal(reducedCore.isAnimating(), false);

  const noCtx = createFakeDom({ hasCanvasCtx: false });
  const fallbackCore = mountLivingIntelligenceCore({
    documentRef: noCtx.documentRef,
    windowRef: noCtx.windowRef,
    requestFrame: () => 99,
    cancelFrame: () => {}
  });
  assert.equal(fallbackCore.isAnimating(), false);
  assert.equal(fallbackCore.backdrop.dataset.coreState, "idle");
});

test("navigation rail expands/collapses, switches active workspace, and toggles eco core", () => {
  const { documentRef } = createFakeDom();
  const selected = [];
  const ecoStates = [];
  const rail = createNavigationRail({
    documentRef,
    onSelect: id => selected.push(id),
    onLowPowerToggle: enabled => ecoStates.push(enabled)
  });

  const expandBtn = rail.element.children[0];
  assert.equal(expandBtn.getAttribute("aria-expanded"), "false");
  expandBtn.click();
  assert.equal(rail.element.classList.contains("is-expanded"), true);
  assert.equal(expandBtn.getAttribute("aria-expanded"), "true");

  const universeBtn = rail.element.children.find(c => c.dataset?.railSection === "universe");
  universeBtn.click();
  assert.deepEqual(selected, ["universe"]);
  assert.equal(rail.getActive(), "universe");

  const footer = rail.element.children.at(-1);
  footer.children[0].click();
  assert.deepEqual(ecoStates, [true]);
  assert.equal(NAV_RAIL_ITEMS.some(item => item.glyph === "⚡"), false, "rail glyphs stay monochrome geometric symbols");
});

test("real status layer shows only actual runtime/study state and never fake system metrics", () => {
  const { documentRef } = createFakeDom();
  const statusBar = documentRef.createElement("div");
  statusBar.id = "hudStatusBar";
  const quickNet = documentRef.createElement("button");
  quickNet.id = "quickNetworkToggle";
  statusBar.append(quickNet);

  const mic = documentRef.createElement("button");
  mic.id = "mic";
  mic.dataset.state = "listening";
  const status = documentRef.createElement("div");
  status.id = "status";
  documentRef.body.append(statusBar, mic, status);

  let helperConnected = true;
  let emergencyLocked = false;
  let indicators = {
    microphone: { permission: "allow", active: true, blocked: false },
    screen: { permission: "ask", active: false, blocked: false },
    clipboard: { permission: "ask", active: false, blocked: false },
    folders: { permission: "ask", active: false, blocked: false },
    browser: { permission: "ask", active: false, blocked: false },
    network: { permission: "block", active: false, blocked: true }
  };
  const studyMock = {
    tasks: { list: () => [{ id: "1" }, { id: "2" }] },
    notes: { list: () => [{ id: "n1" }] }
  };
  assert.equal(countLocalStudyRecords(studyMock), 3);

  const layer = mountRealStatusLayer({
    documentRef,
    statusBar,
    runtimeProvider: () => ({
      isEmergencyLocked: () => emergencyLocked,
      windows: { status: () => ({ connected: helperConnected }) },
      security: {
        autonomy: { getProfile: () => "supervised" },
        sensors: { indicators: () => indicators }
      },
      study: studyMock
    })
  });

  const first = layer.setContext("study");
  assert.equal(first.mic, "MIC · LISTENING");
  assert.equal(first.helper, "HELPER · PAIRED");
  assert.equal(first.memory, "LOCAL · 3 ITEMS");
  assert.equal(first.sensors, "SENSORS · ACTIVE:MIC (supervised)");
  assert.equal(first.context, "CONTEXT · STUDY");
  assert.equal(statusBar.children.some(c => /CPU|RAM|GPU/i.test(c.textContent)), false);

  emergencyLocked = true;
  helperConnected = false;
  indicators = {
    ...indicators,
    microphone: { permission: "block", active: false, blocked: true }
  };
  const locked = layer.refresh();
  assert.equal(locked.mic, "CORE · LOCKED");
  assert.equal(locked.helper, "HELPER · NOT PAIRED");
  assert.equal(locked.sensors, "SENSORS · 2 BLOCKED (supervised)");
});
