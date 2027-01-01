import test from "node:test";
import assert from "node:assert/strict";
import { mountVoiceModeOverlay } from "../src/ui/voice-mode-overlay.js";

function createFakeDom() {
  const byId = new Map();
  function makeNode(tag) {
    const listeners = new Map();
    const attrs = new Map();
    const node = {
      tagName: String(tag).toUpperCase(),
      _id: "",
      get id() { return this._id; },
      set id(val) { this._id = String(val); if (val) byId.set(this._id, this); },
      className: "",
      textContent: "",
      type: "",
      hidden: false,
      dataset: {},
      children: [],
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k) ?? null; },
      addEventListener(type, fn) {
        const list = listeners.get(type) || [];
        list.push(fn);
        listeners.set(type, list);
      },
      click() {
        for (const fn of listeners.get("click") || []) fn({ target: node });
      },
      append(...items) {
        for (const item of items) if (item) node.children.push(item);
      }
    };
    return node;
  }
  const body = makeNode("body");
  const quickRow = makeNode("div");
  quickRow.className = "stage-quick-row";
  return {
    body,
    documentElement: { getAttribute: () => "oracle" },
    createElement: tag => makeNode(tag),
    getElementById: id => byId.get(id) || null,
    querySelector: sel => (sel === ".stage-quick-row" ? quickRow : null),
    findAll(root, pred, out = []) {
      if (pred(root)) out.push(root);
      for (const child of root.children || []) this.findAll(child, pred, out);
      return out;
    }
  };
}

test("voice mode overlay opens from launch button, transitions states, interrupts speech, and closes cleanly", () => {
  const dom = createFakeDom();
  let micToggles = 0;
  let stops = 0;
  let closes = 0;

  const ui = mountVoiceModeOverlay({
    documentRef: dom,
    onToggleMic: () => { micToggles += 1; },
    onStopSpeaking: () => { stops += 1; },
    onClose: () => { closes += 1; }
  });

  const launchBtn = dom.getElementById("voiceModeLaunchBtn");
  const overlay = dom.getElementById("oracleVoiceModeOverlay");
  assert.ok(launchBtn);
  assert.equal(overlay.hidden, true);

  launchBtn.click();
  assert.equal(overlay.hidden, false);
  assert.equal(micToggles, 1);

  ui.setState("listening", "Listening...");
  assert.equal(ui.getState(), "listening");
  const capText = dom.findAll(overlay, n => n.className === "voice-mode-caption")[0].textContent;
  assert.equal(capText, "Speak naturally — I'm listening.");

  ui.setState("speaking", "Your morning study plan is ready.");
  assert.equal(overlay.dataset.voiceState, "speaking");
  assert.equal(ui.getState(), "speaking");

  // Tapping the orb while speaking interrupts immediately instead of restarting mic.
  dom.getElementById("voiceModeOrbBtn").click();
  assert.equal(stops, 1);

  const endBtn = dom.findAll(overlay, n => n.tagName === "BUTTON" && n.textContent === "End")[0];
  endBtn.click();
  assert.equal(overlay.hidden, true);
  assert.equal(stops, 2);
  assert.equal(closes, 1);
});

test("voice mode overlay Whisper button calls onTranscribeWhisper and updates caption", async () => {
  const dom = createFakeDom();
  let calls = 0;
  let nextResult = { ok: true, text: "Open Study Hub" };

  mountVoiceModeOverlay({
    documentRef: dom,
    onTranscribeWhisper: async () => {
      calls += 1;
      return nextResult;
    }
  });

  const overlay = dom.getElementById("oracleVoiceModeOverlay");
  const whisperBtn = dom.getElementById("voiceModeWhisperBtn");
  assert.ok(whisperBtn);

  whisperBtn.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 1);
  assert.equal(
    dom.findAll(overlay, n => n.className === "voice-mode-caption")[0].textContent,
    "Heard: Open Study Hub"
  );

  nextResult = { ok: false, message: "Local Windows helper is not running (start START-TRAY.bat)." };
  whisperBtn.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 2);
  assert.equal(
    dom.findAll(overlay, n => n.className === "voice-mode-caption")[0].textContent,
    "Local Windows helper is not running (start START-TRAY.bat)."
  );
});
