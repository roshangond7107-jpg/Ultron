import test from "node:test";
import assert from "node:assert/strict";
import { createPermissionManager, PERMISSION_LEVELS } from "../src/security/permissions.js";
import { mountApprovalCenter } from "../src/ui/approval-center.js";

function installFakeDom() {
  const listeners = new Map();
  class Element {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.dataset = {};
      this.attrs = {};
      this.handlers = {};
      this.options = [];
      this.className = "";
      this.textContent = "";
      this.value = "";
      this.hidden = false;
      this.disabled = false;
    }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    append(...nodes) { this.children.push(...nodes); }
    appendChild(node) { this.children.push(node); return node; }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    add(opt) { this.options.push(opt); }
    addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); }
    click() { for (const fn of this.handlers.click || []) fn(); }
    change(val) { this.value = val; for (const fn of this.handlers.change || []) fn(); }
    remove() {}
    querySelector(sel) {
      const m = sel.match(/^\[data-([a-z-]+)\]$/);
      if (!m) return null;
      const key = m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      const visit = node => {
        for (const c of node.children || []) {
          if (c.dataset && key in c.dataset) return c;
          const hit = visit(c);
          if (hit) return hit;
        }
        return null;
      };
      return visit(this);
    }
    findAll(fn) {
      const out = [];
      const visit = node => {
        for (const c of node.children || []) {
          if (fn(c)) out.push(c);
          visit(c);
        }
      };
      visit(this);
      return out;
    }
  }

  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevOption = globalThis.Option;

  globalThis.document = { createElement: tag => new Element(tag) };
  globalThis.window = {
    addEventListener: (t, fn) => listeners.set(t, fn),
    removeEventListener: (t) => listeners.delete(t)
  };
  globalThis.Option = function (label, value) { return { label, value }; };

  return {
    parent: new Element("div"),
    restore() {
      globalThis.document = prevDoc;
      globalThis.window = prevWin;
      globalThis.Option = prevOption;
    }
  };
}

test("approval center records scoped permission decisions and requires two-step confirmation to clear all", async () => {
  const dom = installFakeDom();
  try {
    const permissions = createPermissionManager({ storage: null, now: () => 1_700_000_000_000 });
    permissions.registerAction("notes.search", PERMISSION_LEVELS.ALLOWED);
    const runtime = {
      listTools: () => [{ name: "notes.search" }],
      security: {
        permissions: {
          get: a => permissions.getPermission(a),
          set: (a, l, o) => permissions.setPermission(a, l, o),
          decisions: () => permissions.getDecisions(),
          clearAll: o => permissions.clearAll(o)
        }
      },
      tasks: { list: () => [] },
      windows: { listApprovals: async () => [] }
    };

    const handle = mountApprovalCenter(runtime, dom.parent);
    await handle.refresh();
    const select = dom.parent.findAll(n => n.tagName === "SELECT")[0];
    select.change(PERMISSION_LEVELS.BLOCKED);

    assert.equal(permissions.getDecisions().length, 1);
    assert.equal(permissions.getDecisions()[0].scope, "command-policy");
    assert.equal(permissions.getDecisions()[0].decision, PERMISSION_LEVELS.BLOCKED);

    const clearBtn = dom.parent.findAll(n => n.tagName === "BUTTON" && n.textContent === "CLEAR SAVED PERMISSIONS")[0];
    const confirmBtn = dom.parent.findAll(n => n.tagName === "BUTTON" && n.textContent === "CONFIRM CLEAR ALL")[0];
    const cancelBtn = dom.parent.findAll(n => n.tagName === "BUTTON" && n.textContent === "CANCEL")[0];

    assert.equal(confirmBtn.hidden, true);
    clearBtn.click();
    assert.equal(confirmBtn.hidden, false);
    assert.equal(cancelBtn.hidden, false);

    cancelBtn.click();
    assert.equal(permissions.getPermission("notes.search"), PERMISSION_LEVELS.BLOCKED);
    assert.equal(confirmBtn.hidden, true);

    clearBtn.click();
    confirmBtn.click();
    assert.equal(permissions.getPermission("notes.search"), PERMISSION_LEVELS.ASK_FIRST);
    assert.equal(permissions.getDecisions().length, 0);
    assert.equal(select.value, PERMISSION_LEVELS.ASK_FIRST);

    handle.destroy();
  } finally {
    dom.restore();
  }
});

test("approval center mounts autonomy profile and separate sensor permission selectors", async () => {
  const dom = installFakeDom();
  try {
    const permissions = createPermissionManager({ storage: null });
    let profile = "supervised";
    const sensorPerms = { microphone: "ask", screen: "ask", clipboard: "ask", folders: "ask", browser: "ask", network: "block" };
    const runtime = {
      listTools: () => [],
      security: {
        permissions: {
          get: a => permissions.getPermission(a),
          set: (a, l, o) => permissions.setPermission(a, l, o),
          decisions: () => [],
          clearAll: () => true
        },
        autonomy: {
          getProfile: () => profile,
          setProfile: p => { profile = p; return profile; }
        },
        sensors: {
          permissions: () => ({ ...sensorPerms }),
          setPermission: (s, m) => { sensorPerms[s] = m; return sensorPerms; }
        }
      },
      tasks: { list: () => [] },
      windows: { listApprovals: async () => [] }
    };

    const handle = mountApprovalCenter(runtime, dom.parent);
    await handle.refresh();

    const profileSel = dom.parent.findAll(n => n.getAttribute("aria-label") === "Autonomy profile")[0];
    assert.ok(profileSel);
    profileSel.change("scoped-autonomous");
    assert.equal(profile, "scoped-autonomous");

    const screenSel = dom.parent.findAll(n => n.getAttribute("aria-label") === "Sensor permission for screen")[0];
    const networkSel = dom.parent.findAll(n => n.getAttribute("aria-label") === "Sensor permission for network")[0];
    assert.ok(screenSel && networkSel);
    screenSel.change("allow");
    networkSel.change("ask");
    assert.equal(sensorPerms.screen, "allow");
    assert.equal(sensorPerms.network, "ask");

    handle.destroy();
  } finally {
    dom.restore();
  }
});
