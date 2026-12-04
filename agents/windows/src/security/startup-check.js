import { validateConfig } from "../config.js";
import { isPathWithin, normalizeWindowsPath } from "./path-safety.js";
import { stat as nodeStat } from "node:fs/promises";

export async function runStartupSelfCheck({
  config,
  token,
  approvedFolders = [],
  fs = { stat: nodeStat }
} = {}) {
  validateConfig(config);
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
    throw new Error("Startup self-check failed: pairing token is missing or invalid.");
  }
  if (!Array.isArray(approvedFolders)) {
    throw new Error("Startup self-check failed: approved folders list is invalid.");
  }

  for (let index = 0; index < approvedFolders.length; index += 1) {
    let info;
    try { info = await fs.stat(approvedFolders[index]); }
    catch { throw new Error(`Startup self-check failed: approved folder entry ${index + 1} is missing or inaccessible.`); }
    if (!info.isDirectory()) {
      throw new Error(`Startup self-check failed: approved folder entry ${index + 1} is not a directory.`);
    }
  }

  if (config.screenshotsFolder) {
    const screenshotPath = normalizeWindowsPath(config.screenshotsFolder);
    if (!approvedFolders.some(folder => isPathWithin(folder, screenshotPath))) {
      throw new Error("Startup self-check failed: screenshots folder is outside approved folders.");
    }
    let screenshotInfo;
    try { screenshotInfo = await fs.stat(screenshotPath); }
    catch { throw new Error("Startup self-check failed: screenshots folder is missing or inaccessible."); }
    if (!screenshotInfo.isDirectory()) throw new Error("Startup self-check failed: screenshots destination is not a directory.");
  }

  return Object.freeze({ ok: true, foldersChecked: approvedFolders.length, tokenPresent: true });
}
