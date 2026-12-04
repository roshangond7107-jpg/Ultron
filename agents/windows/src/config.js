import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { normalizeWindowsPath } from "./security/path-safety.js";

export const DEFAULT_CONFIG = Object.freeze({
  host: "127.0.0.1",
  port: 4317,
  screenshotsFolder: null
});

const CONFIG_PATH = resolve(dirname(fileURLToPath(import.meta.url)), "../config.json");

export function validateConfig(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Configuration must be a JSON object.");
  }

  const allowedKeys = new Set(["host", "port", "screenshotsFolder"]);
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
