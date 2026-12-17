import test from "node:test";
import assert from "node:assert/strict";
import {
  WAKE_SHORTCUT_LABEL,
  consumeWakeUrlParam,
  matchesWakeShortcut,
  triggerWakeFallback
} from "../src/app/wake-trigger.js";

test("matchesWakeShortcut detects Ctrl+Alt+O without repeat or extra modifiers", () => {
  assert.equal(WAKE_SHORTCUT_LABEL, "Ctrl+Alt+O");
  assert.equal(matchesWakeShortcut({ ctrlKey: true, altKey: true, shiftKey: false, metaKey: false, key: "o" }), true);
  assert.equal(matchesWakeShortcut({ ctrlKey: true, altKey: true, shiftKey: false, metaKey: false, key: "O" }), true);
  assert.equal(matchesWakeShortcut({ ctrlKey: true, altKey: true, shiftKey: false, metaKey: false, key: "o", repeat: true }), false);
  assert.equal(matchesWakeShortcut({ ctrlKey: true, altKey: true, shiftKey: true, metaKey: false, key: "o" }), false);
  assert.equal(matchesWakeShortcut({ ctrlKey: true, altKey: false, shiftKey: false, metaKey: false, key: "o" }), false);
});

test("consumeWakeUrlParam extracts wake source and strips only the wake parameter", () => {
  const replaced = [];
  const locationObj = { pathname: "/", search: "?mode=oracle&wake=hotkey&tab=study", hash: "#chat" };
  const historyObj = { replaceState(_state, _title, url) { replaced.push(url); } };

  const source = consumeWakeUrlParam(locationObj, historyObj);
  assert.equal(source, "hotkey");
  assert.deepEqual(replaced, ["/?mode=oracle&tab=study#chat"]);
  assert.equal(consumeWakeUrlParam({ pathname: "/", search: "" }, historyObj), null);
});

test("triggerWakeFallback stops speech, focuses command input, and invokes single-turn voice cleanly", () => {
  let speechCancelled = 0;
  let focused = 0;
  const startedWith = [];
  const statuses = [];

  const result = triggerWakeFallback({
    source: "hotkey",
    speechOutput: { cancel() { speechCancelled += 1; } },
    voice: { start() {} },
    startVoice(continuous) { startedWith.push(continuous); },
    commandInput: { focus() { focused += 1; } },
    status(text) { statuses.push(text); }
  });

  assert.deepEqual(result, { ok: true, mode: "voice", source: "hotkey" });
  assert.equal(speechCancelled, 1);
  assert.equal(focused, 1);
  assert.deepEqual(startedWith, [false]);
  assert.match(statuses[0], /Global hotkey \(Ctrl\+Alt\+O\) ready/);
});

test("triggerWakeFallback falls back safely to typed input when voice is missing or rejects", async () => {
  const statuses = [];
  let focused = 0;

  const noVoice = triggerWakeFallback({
    source: "tray",
    voice: null,
    commandInput: { focus() { focused += 1; } },
    status(text) { statuses.push(text); }
  });
  assert.deepEqual(noVoice, { ok: true, mode: "text", source: "tray" });
  assert.equal(focused, 1);
  assert.match(statuses.at(-1), /System tray ready — type your command/);

  triggerWakeFallback({
    source: "shortcut",
    voice: { start() {} },
    startVoice() { return Promise.reject(new Error("not allowed")); },
    commandInput: { focus() {} },
    status(text) { statuses.push(text); }
  });
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.match(statuses.at(-1), /Shortcut \(Ctrl\+Alt\+O\) ready — type your command/);
});
