import { pathToFileURL } from "node:url";

export const DEFAULT_WAKE_HOTKEY = "Ctrl+Alt+O";

export const WIN32_MODIFIERS = Object.freeze({
  ALT: 0x0001,
  CONTROL: 0x0002,
  SHIFT: 0x0004,
  WIN: 0x0008,
  NOREPEAT: 0x4000
});

const MODIFIER_ALIASES = Object.freeze({
  ctrl: { label: "Ctrl", mask: WIN32_MODIFIERS.CONTROL },
  control: { label: "Ctrl", mask: WIN32_MODIFIERS.CONTROL },
  alt: { label: "Alt", mask: WIN32_MODIFIERS.ALT },
  shift: { label: "Shift", mask: WIN32_MODIFIERS.SHIFT },
  win: { label: "Win", mask: WIN32_MODIFIERS.WIN },
  windows: { label: "Win", mask: WIN32_MODIFIERS.WIN },
  meta: { label: "Win", mask: WIN32_MODIFIERS.WIN }
});

const MODIFIER_ORDER = Object.freeze(["Ctrl", "Alt", "Shift", "Win"]);

function resolveVirtualKey(rawKey) {
  const token = String(rawKey ?? "").trim().toUpperCase();
  if (/^[A-Z]$/.test(token)) {
    return { key: token, virtualKey: token.charCodeAt(0) };
  }
  if (/^[0-9]$/.test(token)) {
    return { key: token, virtualKey: token.charCodeAt(0) };
  }
  const fnMatch = /^F([1-9]|1[0-2])$/.exec(token);
  if (fnMatch) {
    return { key: token, virtualKey: 0x6f + Number(fnMatch[1]) };
  }
  if (token === "SPACE") {
    return { key: "Space", virtualKey: 0x20 };
  }
  return null;
}

export function parseHotkeySpec(spec = DEFAULT_WAKE_HOTKEY) {
  if (typeof spec !== "string" || !spec.trim()) {
    throw new Error("Wake hotkey must be a non-empty shortcut string such as Ctrl+Alt+O.");
  }
  const parts = spec.split("+").map(part => part.trim()).filter(Boolean);
  if (parts.length < 2 || parts.length > 5) {
    throw new Error("Wake hotkey must include at least one modifier and one key (for example Ctrl+Alt+O).");
  }

  const seenModifiers = new Set();
  let modifiersMask = WIN32_MODIFIERS.NOREPEAT;
  let resolvedKey = null;

  for (const part of parts) {
    const mod = MODIFIER_ALIASES[part.toLowerCase()];
    if (mod) {
      if (seenModifiers.has(mod.label)) {
        throw new Error(`Duplicate modifier "${mod.label}" in wake hotkey.`);
      }
      seenModifiers.add(mod.label);
      modifiersMask |= mod.mask;
      continue;
    }

    if (resolvedKey) {
      throw new Error("Wake hotkey must specify only one primary key.");
    }
    resolvedKey = resolveVirtualKey(part);
    if (!resolvedKey) {
      throw new Error(`Unsupported wake hotkey key "${part}". Use A-Z, 0-9, F1-F12, or Space.`);
    }
  }

  if (seenModifiers.size === 0 || !resolvedKey) {
    throw new Error("Wake hotkey requires both modifier(s) (Ctrl/Alt/Shift/Win) and a primary key.");
  }

  const orderedModifiers = MODIFIER_ORDER.filter(label => seenModifiers.has(label));
  return Object.freeze({
    label: `${orderedModifiers.join("+")}+${resolvedKey.key}`,
    modifiers: Object.freeze(orderedModifiers),
    modifiersMask,
    key: resolvedKey.key,
    virtualKey: resolvedKey.virtualKey
  });
}

export function buildWakeAppUrl(appOrigin = "http://127.0.0.1:3000", source = "tray") {
  let parsed;
  try {
    parsed = new URL(String(appOrigin || "").trim());
  } catch {
    throw new Error("appOrigin must be an HTTP loopback origin such as http://127.0.0.1:3000.");
  }
  if (
    parsed.protocol !== "http:" ||
    !["127.0.0.1", "localhost"].includes(parsed.hostname) ||
    parsed.username ||
    parsed.password ||
    parsed.pathname !== "/" ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error("appOrigin must be an HTTP loopback origin such as http://127.0.0.1:3000.");
  }
  const cleanSource = source === "hotkey" ? "hotkey" : "tray";
  return `${parsed.origin}/?wake=${cleanSource}`;
}

export const POWERSHELL_HOTKEY_CSHARP = String.raw`
using System;
using System.Runtime.InteropServices;
using System.Windows.Forms;

public sealed class OracleHotKeyWindow : NativeWindow, IDisposable {
  private const int WM_HOTKEY = 0x0312;
  private bool _registered;
  private int _hotKeyId;

  [DllImport("user32.dll", SetLastError = true)]
  private static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

  [DllImport("user32.dll", SetLastError = true)]
  private static extern bool UnregisterHotKey(IntPtr hWnd, int id);

  public event EventHandler HotKeyPressed;

  public OracleHotKeyWindow() {
    CreateHandle(new CreateParams());
  }

  public bool Register(int id, uint modifiers, uint virtualKey) {
    if (_registered) {
      UnregisterHotKey(Handle, _hotKeyId);
      _registered = false;
    }
    _hotKeyId = id;
    _registered = RegisterHotKey(Handle, id, modifiers, virtualKey);
    return _registered;
  }

  public void Unregister() {
    if (_registered && Handle != IntPtr.Zero) {
      UnregisterHotKey(Handle, _hotKeyId);
      _registered = false;
    }
  }

  protected override void WndProc(ref Message m) {
    if (m.Msg == WM_HOTKEY && m.WParam.ToInt32() == _hotKeyId) {
      EventHandler handler = HotKeyPressed;
      if (handler != null) {
        handler(this, EventArgs.Empty);
      }
      return;
    }
    base.WndProc(ref m);
  }

  public void Dispose() {
    Unregister();
    if (Handle != IntPtr.Zero) {
      DestroyHandle();
    }
  }
}
`.trim();

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const spec = args[0] === "--parse" ? (args[1] || DEFAULT_WAKE_HOTKEY) : DEFAULT_WAKE_HOTKEY;
  try {
    const parsed = parseHotkeySpec(spec);
    process.stdout.write(`${JSON.stringify(parsed)}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
