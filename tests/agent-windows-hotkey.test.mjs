import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  DEFAULT_WAKE_HOTKEY,
  POWERSHELL_HOTKEY_CSHARP,
  WIN32_MODIFIERS,
  buildWakeAppUrl,
  parseHotkeySpec
} from "../agents/windows/src/hotkey.js";
import { DEFAULT_CONFIG, loadConfig, validateConfig } from "../agents/windows/src/config.js";

test("parseHotkeySpec normalizes default and custom Win32 modifiers and virtual keys", () => {
  const def = parseHotkeySpec();
  assert.equal(def.label, DEFAULT_WAKE_HOTKEY);
  assert.equal(def.virtualKey, "O".charCodeAt(0));
  assert.equal(def.modifiersMask, WIN32_MODIFIERS.CONTROL | WIN32_MODIFIERS.ALT | WIN32_MODIFIERS.NOREPEAT);

  const fnKey = parseHotkeySpec("shift+alt+ctrl+f9");
  assert.equal(fnKey.label, "Ctrl+Alt+Shift+F9");
  assert.equal(fnKey.virtualKey, 0x78);

  const spaceKey = parseHotkeySpec("win+space");
  assert.equal(spaceKey.label, "Win+Space");
  assert.equal(spaceKey.virtualKey, 0x20);
});

test("parseHotkeySpec rejects missing modifiers, duplicate modifiers, and multi-key strings", () => {
  assert.throws(() => parseHotkeySpec(""), /non-empty shortcut string/);
  assert.throws(() => parseHotkeySpec("O"), /at least one modifier/);
  assert.throws(() => parseHotkeySpec("Ctrl+Ctrl+O"), /Duplicate modifier/);
  assert.throws(() => parseHotkeySpec("Ctrl+Alt"), /modifier\(s\).*primary key/);
  assert.throws(() => parseHotkeySpec("Ctrl+A+B"), /only one primary key/);
  assert.throws(() => parseHotkeySpec("Ctrl+Escape"), /Unsupported wake hotkey key/);
});

test("buildWakeAppUrl permits only HTTP loopback origins and canonical wake sources", () => {
  assert.equal(buildWakeAppUrl("http://127.0.0.1:3000", "hotkey"), "http://127.0.0.1:3000/?wake=hotkey");
  assert.equal(buildWakeAppUrl("http://localhost:4173", "tray"), "http://localhost:4173/?wake=tray");
  assert.throws(() => buildWakeAppUrl("https://127.0.0.1:3000"), /HTTP loopback origin/);
  assert.throws(() => buildWakeAppUrl("http://example.com:3000"), /HTTP loopback origin/);
});

test("config validates wakeHotkey and preserves DEFAULT_CONFIG fallback", async () => {
  assert.equal(DEFAULT_CONFIG.wakeHotkey, DEFAULT_WAKE_HOTKEY);
  assert.equal(validateConfig({ wakeHotkey: "alt+ctrl+f8" }).wakeHotkey, "Ctrl+Alt+F8");
  assert.throws(() => validateConfig({ wakeHotkey: "F8" }), /at least one modifier/);

  const loaded = await loadConfig({
    path: "missing-config-path",
    readFileImpl: async () => {
      const error = new Error("ENOENT");
      error.code = "ENOENT";
      throw error;
    }
  });
  assert.equal(loaded.wakeHotkey, DEFAULT_WAKE_HOTKEY);
});

test("Win32 hotkey registration script exposes RegisterHotKey and UnregisterHotKey cleanly", async () => {
  assert.match(POWERSHELL_HOTKEY_CSHARP, /RegisterHotKey/);
  assert.match(POWERSHELL_HOTKEY_CSHARP, /UnregisterHotKey/);
  const trayScript = await readFile(new URL("../agents/windows/START-TRAY.ps1", import.meta.url), "utf8");
  assert.match(trayScript, /Wake ORACLE Now/);
  assert.match(trayScript, /OracleHotKeyWindow/);
});
