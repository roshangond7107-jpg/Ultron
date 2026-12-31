import test from "node:test";
import assert from "node:assert/strict";
import { mountWindowsAgentPanel } from "../src/ui/windows-agent-panel.js";

class FakeDomNode {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.attrs = {};
    this.dataset = {};
    this.handlers = {};
    this.textContent = "";
    this.value = "";
    this.className = "";
  }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  getAttribute(name) { return this.attrs[name] ?? null; }
  addEventListener(name, handler) { (this.handlers[name] ||= []).push(handler); }
  focus() {}
  click() { for (const h of this.handlers.click || []) h({ currentTarget: this }); }
  append(...nodes) { for (const n of nodes) if (typeof n !== "string") this.children.push(n); }
  appendChild(node) { this.append(node); return node; }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  findAll(predicate) {
    const out = [];
    for (const child of this.children) {
      if (predicate(child)) out.push(child);
      out.push(...child.findAll(predicate));
    }
    return out;
  }
  querySelector(selector) {
    if (selector === "[data-windows-agent-panel]") return this.findAll(n => n.dataset.windowsAgentPanel === "true")[0] || null;
    return null;
  }
}

test("Windows panel submits folder actions from the inline path field without blocking prompts", async () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = { createElement: tag => new FakeDomNode(tag) };
  globalThis.window = { addEventListener() {} };
  const calls = [];
  try {
    const host = new FakeDomNode("div");
    const runtime = {
      windows: {
        status: () => ({ connected: true }),
        connect: async () => ({ ok: true }),
        disconnect: () => {},
        listApprovals: async () => ({ ok: true, data: [] }),
        submit: async (action, args) => { calls.push({ action, args }); return { ok: true, message: "Listed." }; },
        approve: async () => ({ ok: true, message: "ok" }),
        deny: async () => ({ ok: true, message: "ok" })
      }
    };
    mountWindowsAgentPanel(runtime, host);
    const pathField = host.findAll(n => n.getAttribute("aria-label") === "Approved Windows path")[0];
    const listBtn = host.findAll(n => n.tagName === "BUTTON" && n.textContent === "LIST APPROVED FOLDER")[0];
    assert.ok(pathField && listBtn);
    pathField.value = "C:\\Users\\Student\\Documents";
    listBtn.click();
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.deepEqual(calls, [{ action: "listFolder", args: { path: "C:\\Users\\Student\\Documents" } }]);
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test("Windows panel updates status when disconnected by emergency lock", async () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const listeners = new Map();
  let connected = true;
  let locked = false;
  globalThis.document = { createElement: tag => new FakeDomNode(tag) };
  globalThis.window = {
    addEventListener(name, fn) { (listeners.get(name) || listeners.set(name, []).get(name)).push(fn); }
  };
  try {
    const host = new FakeDomNode("div");
    const runtime = {
      isEmergencyLocked: () => locked,
      windows: {
        status: () => ({ connected }),
        connect: async () => ({ ok: true }),
        disconnect: () => { connected = false; },
        listApprovals: async () => ({ ok: true, data: [] }),
        submit: async () => ({ ok: true, message: "ok" }),
        approve: async () => ({ ok: true, message: "ok" }),
        deny: async () => ({ ok: true, message: "ok" })
      }
    };
    mountWindowsAgentPanel(runtime, host);
    const statusNode = host.findAll(n => n.tagName === "P" && n.getAttribute("aria-live") === "polite")[0];
    assert.match(statusNode.textContent, /^CONNECTED/);

    connected = false;
    locked = true;
    for (const fn of listeners.get("oracle:windows-agent-update") || []) await fn();
    assert.match(statusNode.textContent, /DISCONNECTED .*EMERGENCY LOCK ACTIVE/);
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test("Windows panel discovers open windows and dispatches focusWindow and closeWindow safely", async () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = { createElement: tag => new FakeDomNode(tag) };
  globalThis.window = { addEventListener() {} };
  const calls = [];
  try {
    const host = new FakeDomNode("div");
    const runtime = {
      windows: {
        status: () => ({ connected: true }),
        connect: async () => ({ ok: true }),
        disconnect: () => {},
        listApprovals: async () => ({ ok: true, data: [] }),
        submit: async (action, args) => {
          calls.push({ action, args });
          if (action === "listWindows") {
            return {
              ok: true,
              code: "OK",
              message: "Windows listed.",
              data: { result: { windows: [{ pid: 432, processName: "notepad", title: "Revision Plan.txt" }] } }
            };
          }
          return { ok: true, code: "APPROVAL_REQUIRED", message: "Approval required.", data: { readBack: "Pending" } };
        },
        approve: async () => ({ ok: true, message: "ok" }),
        deny: async () => ({ ok: true, message: "ok" })
      }
    };
    mountWindowsAgentPanel(runtime, host);
    const filterInput = host.findAll(n => n.getAttribute("aria-label") === "Filter open windows")[0];
    const listWindowsBtn = host.findAll(n => n.tagName === "BUTTON" && n.textContent === "LIST OPEN WINDOWS")[0];
    filterInput.value = "note";
    listWindowsBtn.click();
    await new Promise(resolve => setTimeout(resolve, 10));

    const focusBtn = host.findAll(n => n.tagName === "BUTTON" && n.textContent === "FOCUS")[0];
    const closeBtn = host.findAll(n => n.tagName === "BUTTON" && n.textContent === "CLOSE GENTLY")[0];
    assert.ok(focusBtn && closeBtn);
    focusBtn.click();
    closeBtn.click();
    await new Promise(resolve => setTimeout(resolve, 10));

    assert.deepEqual(calls, [
      { action: "listWindows", args: { query: "note" } },
      { action: "focusWindow", args: { pid: 432, processName: "notepad" } },
      { action: "closeWindow", args: { pid: 432, processName: "notepad" } }
    ]);
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test("Windows panel submits W-015 screenshot/clipboard controls and W-009 capability scope toggles", async () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = { createElement: tag => new FakeDomNode(tag) };
  globalThis.window = { addEventListener() {} };
  const calls = [];
  let revoked = [];
  try {
    const host = new FakeDomNode("div");
    const runtime = {
      windows: {
        status: () => ({ connected: true }),
        connect: async () => ({ ok: true }),
        disconnect: () => {},
        listApprovals: async () => ({ ok: true, data: [] }),
        listCapabilities: async () => ({ ok: true, data: { scopes: ["clipboard"], revokedScopes: revoked } }),
        revokeScope: async scope => { revoked = [scope]; calls.push({ revoke: scope }); return { ok: true, message: "Revoked." }; },
        restoreScope: async scope => { revoked = []; calls.push({ restore: scope }); return { ok: true, message: "Restored." }; },
        submit: async (action, args) => { calls.push({ action, args }); return { ok: true, code: "APPROVAL_REQUIRED", data: { readBack: "Pending" } }; },
        approve: async () => ({ ok: true, message: "ok" }),
        deny: async () => ({ ok: true, message: "ok" })
      }
    };
    mountWindowsAgentPanel(runtime, host);
    const shotBtn = host.findAll(n => n.tagName === "BUTTON" && n.textContent === "CAPTURE SCREENSHOT")[0];
    const clipField = host.findAll(n => n.getAttribute("aria-label") === "Text for Windows clipboard")[0];
    const clipWriteBtn = host.findAll(n => n.tagName === "BUTTON" && n.textContent === "COPY TO CLIPBOARD")[0];
    const clipReadBtn = host.findAll(n => n.tagName === "BUTTON" && n.textContent === "READ CLIPBOARD")[0];
    const connectBtn = host.findAll(n => n.tagName === "BUTTON" && n.textContent === "CONNECT WINDOWS HELPER")[0];

    shotBtn.click();
    clipField.value = "Exam timetable note";
    clipWriteBtn.click();
    clipReadBtn.click();
    connectBtn.click();
    await new Promise(resolve => setTimeout(resolve, 15));

    assert.equal(clipField.value, "");
    const revokeBtn = host.findAll(n => n.tagName === "BUTTON" && n.textContent === "REVOKE SCOPE")[0];
    assert.ok(revokeBtn);
    revokeBtn.click();
    await new Promise(resolve => setTimeout(resolve, 15));

    assert.deepEqual(calls, [
      { action: "takeScreenshot", args: {} },
      { action: "clipboardWrite", args: { text: "Exam timetable note" } },
      { action: "clipboardRead", args: {} },
      { revoke: "clipboard" }
    ]);
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test("Windows panel searches approved files and submits copy/move/rename/undo controls", async () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = { createElement: tag => new FakeDomNode(tag) };
  globalThis.window = { addEventListener() {} };
  const calls = [];
  try {
    const host = new FakeDomNode("div");
    const runtime = {
      windows: {
        status: () => ({ connected: true }),
        connect: async () => ({ ok: true }),
        disconnect: () => {},
        listApprovals: async () => ({ ok: true, data: [] }),
        submit: async (action, args) => {
          calls.push({ action, args });
          if (action === "searchFiles") {
            return {
              ok: true,
              code: "OK",
              message: "Found files.",
              data: { result: { matches: [{ name: "biology.pdf", path: "C:\\Safe\\biology.pdf", relativePath: "biology.pdf" }] } }
            };
          }
          return { ok: true, code: "APPROVAL_REQUIRED", data: { readBack: "Pending" } };
        },
        approve: async () => ({ ok: true, message: "ok" }),
        deny: async () => ({ ok: true, message: "ok" })
      }
    };
    mountWindowsAgentPanel(runtime, host);
    const searchInput = host.findAll(n => n.getAttribute("aria-label") === "Search approved Windows files")[0];
    const searchBtn = host.findAll(n => n.tagName === "BUTTON" && n.textContent === "SEARCH APPROVED FILES")[0];
    searchInput.value = "biology";
    searchBtn.click();
    await new Promise(resolve => setTimeout(resolve, 15));

    const usePathBtn = host.findAll(n => n.tagName === "BUTTON" && n.textContent === "USE PATH")[0];
    assert.ok(usePathBtn);
    usePathBtn.click();

    const destInput = host.findAll(n => n.getAttribute("aria-label") === "Destination Windows path or new name")[0];
    destInput.value = "C:\\Safe\\Archive\\biology-copy.pdf";
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "PREVIEW COPY")[0].click();
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "COPY FILE")[0].click();
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "UNDO LAST FILE OP")[0].click();
    await new Promise(resolve => setTimeout(resolve, 15));

    assert.deepEqual(calls, [
      { action: "searchFiles", args: { query: "biology" } },
      { action: "copyFile", args: { sourcePath: "C:\\Safe\\biology.pdf", destinationPath: "C:\\Safe\\Archive\\biology-copy.pdf", dryRun: true } },
      { action: "copyFile", args: { sourcePath: "C:\\Safe\\biology.pdf", destinationPath: "C:\\Safe\\Archive\\biology-copy.pdf", dryRun: false } },
      { action: "undoLastFileOp", args: {} }
    ]);

    const orientationSel = host.findAll(n => n.getAttribute("aria-label") === "Photo orientation filter")[0];
    orientationSel.value = "landscape";
    searchInput.value = "campus";
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "SEARCH PHOTOS")[0].click();
    await new Promise(resolve => setTimeout(resolve, 15));
    assert.deepEqual(calls.at(-1), { action: "searchPhotos", args: { query: "campus", orientation: "landscape" } });
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test("Windows panel inspects UI controls and dispatches uiClickControl, sendKeys, and mouseAction safely", async () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = { createElement: tag => new FakeDomNode(tag) };
  globalThis.window = { addEventListener() {} };
  const calls = [];
  try {
    const host = new FakeDomNode("div");
    const runtime = {
      windows: {
        status: () => ({ connected: true }),
        connect: async () => ({ ok: true }),
        disconnect: () => {},
        listApprovals: async () => ({ ok: true, data: [] }),
        submit: async (action, args) => {
          calls.push({ action, args });
          if (action === "inspectUi") {
            return {
              ok: true,
              code: "OK",
              message: "Inspected.",
              data: {
                result: {
                  window: { pid: 101, processName: "notepad", title: "Untitled - Notepad" },
                  elements: [{ automationId: "btnSave", name: "Save", controlType: "Button", bounds: { x: 100, y: 200, width: 40, height: 20 } }]
                }
              }
            };
          }
          return { ok: true, code: "APPROVAL_REQUIRED", data: { readBack: "Pending UI action" } };
        },
        approve: async () => ({ ok: true, message: "ok" }),
        deny: async () => ({ ok: true, message: "ok" })
      }
    };
    mountWindowsAgentPanel(runtime, host);
    const procField = host.findAll(n => n.getAttribute("aria-label") === "UI target process name")[0];
    const inspectBtn = host.findAll(n => n.tagName === "BUTTON" && n.textContent === "INSPECT WINDOW UI")[0];
    procField.value = "notepad";
    inspectBtn.click();
    await new Promise(resolve => setTimeout(resolve, 15));

    const useCtrlBtn = host.findAll(n => n.tagName === "BUTTON" && n.textContent === "USE CONTROL")[0];
    assert.ok(useCtrlBtn);
    useCtrlBtn.click();

    const keysField = host.findAll(n => n.getAttribute("aria-label") === "UI keyboard input")[0];
    keysField.value = "Ctrl+S";
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "CLICK UI CONTROL")[0].click();
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "SEND KEYS")[0].click();
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "MOUSE CLICK")[0].click();
    await new Promise(resolve => setTimeout(resolve, 15));

    assert.deepEqual(calls, [
      { action: "inspectUi", args: { processName: "notepad" } },
      { action: "uiClickControl", args: { processName: "notepad", name: "btnSave" } },
      { action: "sendKeys", args: { processName: "notepad", shortcut: "Ctrl+S" } },
      { action: "mouseAction", args: { processName: "notepad", action: "click", x: 120, y: 210, button: "left" } }
    ]);
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test("Windows panel dispatches W-017 notification, audio, and user-settings controls safely", async () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = { createElement: tag => new FakeDomNode(tag) };
  globalThis.window = { addEventListener() {} };
  const calls = [];
  try {
    const host = new FakeDomNode("div");
    const runtime = {
      windows: {
        status: () => ({ connected: true }),
        connect: async () => ({ ok: true }),
        disconnect: () => {},
        listApprovals: async () => ({ ok: true, data: [] }),
        submit: async (action, args) => {
          calls.push({ action, args });
          return { ok: true, code: "APPROVAL_REQUIRED", data: { readBack: "Pending system action" } };
        },
        approve: async () => ({ ok: true, message: "ok" }),
        deny: async () => ({ ok: true, message: "ok" })
      }
    };
    mountWindowsAgentPanel(runtime, host);
    const noticeInput = host.findAll(n => n.getAttribute("aria-label") === "Windows notification message")[0];
    const volumeInput = host.findAll(n => n.getAttribute("aria-label") === "Windows audio volume percent")[0];
    noticeInput.value = "Session saved";
    volumeInput.value = "65";

    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "SEND NOTIFICATION")[0].click();
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "GET AUDIO & SETTINGS")[0].click();
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "SET VOLUME")[0].click();
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "MUTE AUDIO")[0].click();
    await new Promise(resolve => setTimeout(resolve, 15));

    assert.deepEqual(calls, [
      { action: "sendNotification", args: { title: "ORACLE", body: "Session saved", level: "info" } },
      { action: "getUserSettings", args: { setting: "all" } },
      { action: "audioControl", args: { action: "set", level: 65 } },
      { action: "audioControl", args: { action: "mute" } }
    ]);
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test("Windows panel dispatches W-018 browser session and W-003..W-006 local voice controls safely", async () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = { createElement: tag => new FakeDomNode(tag) };
  globalThis.window = { addEventListener() {} };
  const calls = [];
  try {
    const host = new FakeDomNode("div");
    const runtime = {
      windows: {
        status: () => ({ connected: true }),
        connect: async () => ({ ok: true }),
        disconnect: () => {},
        listApprovals: async () => ({ ok: true, data: [] }),
        submit: async (action, args) => {
          calls.push({ action, args });
          return { ok: true, code: "APPROVAL_REQUIRED", data: { readBack: "Pending approval" } };
        },
        approve: async () => ({ ok: true, message: "ok" }),
        deny: async () => ({ ok: true, message: "ok" })
      }
    };
    mountWindowsAgentPanel(runtime, host);
    const browserSelect = host.findAll(n => n.getAttribute("aria-label") === "Target browser profile")[0];
    const urlInput = host.findAll(n => n.getAttribute("aria-label") === "Browser URL to open")[0];
    const voiceInput = host.findAll(n => n.getAttribute("aria-label") === "Local voice transcript or text")[0];
    browserSelect.value = "chrome";
    urlInput.value = "https://example.com/study";
    voiceInput.value = "Hey Oracle, help";

    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "PREVIEW BROWSER URL")[0].click();
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "OPEN IN BROWSER")[0].click();
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "PLAN WORKFLOW")[0].click();
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "VOICE STATUS")[0].click();
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "MUTE LOCAL MIC")[0].click();
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "BARGE-IN STOP")[0].click();
    host.findAll(n => n.tagName === "BUTTON" && n.textContent === "TEST WAKE WORD")[0].click();
    await new Promise(resolve => setTimeout(resolve, 15));

    assert.deepEqual(calls, [
      { action: "openBrowserUrl", args: { browser: "chrome", url: "https://example.com/study", dryRun: true } },
      { action: "openBrowserUrl", args: { browser: "chrome", url: "https://example.com/study" } },
      { action: "planBrowserWorkflow", args: { browser: "chrome", steps: [{ action: "openUrl", url: "https://example.com/study" }] } },
      { action: "localVoiceStatus", args: {} },
      { action: "localVoiceControl", args: { command: "muteMic" } },
      { action: "localVoiceControl", args: { command: "bargeIn" } },
      { action: "localVoiceControl", args: { command: "evaluateWake", transcript: "Hey Oracle, help" } }
    ]);
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});
