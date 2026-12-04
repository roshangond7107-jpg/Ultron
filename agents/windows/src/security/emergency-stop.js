import { access as nodeAccess } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_EMERGENCY_STOP_FILE = resolve(dirname(fileURLToPath(import.meta.url)), "../../EMERGENCY_STOP");

export async function emergencyStopExists({ path = DEFAULT_EMERGENCY_STOP_FILE, access = nodeAccess } = {}) {
  try {
    await access(path);
    return true;
  } catch (error) {
    if (error?.code === "ENOENT") return false;
    // Unknown filesystem errors fail closed.
    return true;
  }
}
