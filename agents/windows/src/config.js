import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { normalizeWindowsPath } from "./security/path-safety.js";
import { DEFAULT_WAKE_HOTKEY, parseHotkeySpec } from "./hotkey.js";

export const DEFAULT_CONFIG = Object.freeze({
  host: "127.0.0.1",
  port: 4317,
  screenshotsFolder: null,
  appOrigin: "http://127.0.0.1:3000",
  wakeHotkey: DEFAULT_WAKE_HOTKEY
});

const CONFIG_PATH = resolve(dirname(fileURLToPath(import.meta.url)), "../config.json");

export function validateConfig(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Configuration must be a JSON object.");
  }

  const allowedKeys = new Set(["host", "port", "screenshotsFolder", "appOrigin", "wakeHotkey"]);
  for (const key of Object.keys(value)) {
    if (!allowedKeys.has(key)) {
      throw new Error(`Unknown configuration option: "${key}".`);
    }
  }

  const config = { ...DEFAULT_CONFIG, ...value };

  if (config.host !== "127.0.0.1") {
    throw new Error('The "host" setting must be exactly "127.0.0.1". The helper cannot bind to a network interface.');
  }

  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    throw new Error('The "port" setting must be an integer from 1 to 65535.');
  }

  if (config.screenshotsFolder === "") config.screenshotsFolder = null;
  if (config.screenshotsFolder !== null) {
    try { config.screenshotsFolder = normalizeWindowsPath(config.screenshotsFolder); }
    catch { throw new Error('The "screenshotsFolder" setting must be an absolute local Windows path.'); }
  }

  if (config.wakeHotkey === "" || config.wakeHotkey === null || config.wakeHotkey === undefined) {
    config.wakeHotkey = DEFAULT_WAKE_HOTKEY;
  } else {
    config.wakeHotkey = parseHotkeySpec(config.wakeHotkey).label;
  }

  let appOrigin;
  try { appOrigin = new URL(config.appOrigin); } catch { throw new Error('The "appOrigin" setting must be the local ORACLE app origin.'); }
  if (appOrigin.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(appOrigin.hostname) ||
      appOrigin.username || appOrigin.password || appOrigin.pathname !== "/" || appOrigin.search || appOrigin.hash) {
    throw new Error('The "appOrigin" setting must be an HTTP loopback origin such as http://127.0.0.1:3000.');
  }
  config.appOrigin = appOrigin.origin;
  return Object.freeze(config);
}

export async function loadConfig({ path = CONFIG_PATH, readFileImpl = readFile } = {}) {
  let text;
  try {
    text = await readFileImpl(path, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return validateConfig({});
    throw new Error(`Could not read the Windows helper config: ${error.message}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Configuration file is not valid JSON.");
  }

  return validateConfig(parsed);
}
