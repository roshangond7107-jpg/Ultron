// Adapter boundary for Claude's future command-contract.js.
// This module intentionally does not assume a registration API or invent a contract.

export const WINDOWS_COMMAND_NAMES = Object.freeze([
  "windows.openApp",
  "windows.openFolder",
  "windows.openFile",
  "windows.listFolder",
  "windows.fileInfo",
  "windows.takeScreenshot",
  "windows.screenContext",
  "windows.clipboardRead",
  "windows.clipboardWrite",
  "windows.clipboardClear",
  "windows.listWindows",
  "windows.focusWindow",
  "windows.closeWindow",
  "windows.inspectUi",
  "windows.uiClickControl",
  "windows.sendKeys",
  "windows.mouseAction",
  "windows.sendNotification",
  "windows.audioControl",
  "windows.getUserSettings",
  "windows.searchFiles",
  "windows.searchPhotos",
  "windows.copyFile",
  "windows.moveFile",
  "windows.renameFile",
  "windows.undoLastFileOp",
  "windows.openBrowserUrl",
  "windows.planBrowserWorkflow",
  "windows.localVoiceStatus",
  "windows.localVoiceControl",
  "windows.planReleaseUpdate"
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
    "windows.screenContext": args => dispatcher.dispatch("screenContext", args),
    "windows.clipboardRead": args => dispatcher.dispatch("clipboardRead", args),
    "windows.clipboardWrite": args => dispatcher.dispatch("clipboardWrite", args),
    "windows.clipboardClear": args => dispatcher.dispatch("clipboardClear", args),
    "windows.listWindows": args => dispatcher.dispatch("listWindows", args),
    "windows.focusWindow": args => dispatcher.dispatch("focusWindow", args),
    "windows.closeWindow": args => dispatcher.dispatch("closeWindow", args),
    "windows.inspectUi": args => dispatcher.dispatch("inspectUi", args),
    "windows.uiClickControl": args => dispatcher.dispatch("uiClickControl", args),
    "windows.sendKeys": args => dispatcher.dispatch("sendKeys", args),
    "windows.mouseAction": args => dispatcher.dispatch("mouseAction", args),
    "windows.sendNotification": args => dispatcher.dispatch("sendNotification", args),
    "windows.audioControl": args => dispatcher.dispatch("audioControl", args),
    "windows.getUserSettings": args => dispatcher.dispatch("getUserSettings", args),
    "windows.searchFiles": args => dispatcher.dispatch("searchFiles", args),
    "windows.searchPhotos": args => dispatcher.dispatch("searchPhotos", args),
    "windows.copyFile": args => dispatcher.dispatch("copyFile", args),
    "windows.moveFile": args => dispatcher.dispatch("moveFile", args),
    "windows.renameFile": args => dispatcher.dispatch("renameFile", args),
    "windows.undoLastFileOp": args => dispatcher.dispatch("undoLastFileOp", args),
    "windows.openBrowserUrl": args => dispatcher.dispatch("openBrowserUrl", args),
    "windows.planBrowserWorkflow": args => dispatcher.dispatch("planBrowserWorkflow", args),
    "windows.localVoiceStatus": args => dispatcher.dispatch("localVoiceStatus", args),
    "windows.localVoiceControl": args => dispatcher.dispatch("localVoiceControl", args),
    "windows.planReleaseUpdate": args => dispatcher.dispatch("planReleaseUpdate", args)
  });
}
