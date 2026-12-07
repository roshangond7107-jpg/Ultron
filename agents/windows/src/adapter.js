// Adapter boundary for Claude's future command-contract.js.
// This module intentionally does not assume a registration API or invent a contract.

export const WINDOWS_COMMAND_NAMES = Object.freeze([
  "windows.openApp",
  "windows.openFolder",
  "windows.openFile",
  "windows.listFolder",
  "windows.fileInfo",
  "windows.takeScreenshot",
  "windows.clipboardRead",
  "windows.clipboardWrite",
  "windows.clipboardClear",
  "windows.listWindows",
  "windows.focusWindow",
  "windows.closeWindow"
]);

export function createWindowsCommandHandlers(dispatcher) {
  if (!dispatcher || typeof dispatcher.dispatch !== "function") {
    throw new TypeError("A Windows action dispatcher is required.");
  }

  return Object.freeze({
    "windows.openApp": args => dispatcher.dispatch("openApp", args),
    "windows.openFolder": args => dispatcher.dispatch("openFolder", args),
    "windows.openFile": args => dispatcher.dispatch("openFile", args),
    "windows.listFolder": args => dispatcher.dispatch("listFolder", args),
    "windows.fileInfo": args => dispatcher.dispatch("fileInfo", args),
    "windows.takeScreenshot": args => dispatcher.dispatch("takeScreenshot", args),
    "windows.clipboardRead": args => dispatcher.dispatch("clipboardRead", args),
    "windows.clipboardWrite": args => dispatcher.dispatch("clipboardWrite", args),
    "windows.clipboardClear": args => dispatcher.dispatch("clipboardClear", args),
    "windows.listWindows": args => dispatcher.dispatch("listWindows", args),
    "windows.focusWindow": args => dispatcher.dispatch("focusWindow", args),
    "windows.closeWindow": args => dispatcher.dispatch("closeWindow", args)
  });
}
