import { TextDecoder } from "node:util";
import { ActionError } from "../actions/action-error.js";

/** Runs a fixed PowerShell script with shell disabled and minimal arguments. */
export function runFixedPowerShell(spawner, executable, script, env, timeoutMs, errorLabel = "Windows action") {
  return new Promise((resolve, reject) => {
    let child;
    let spawned = false;
    let settled = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(value);
    };
    const timer = setTimeout(() => {
      try { child?.kill?.(); } catch {}
      finish(new ActionError("TIMEOUT", `${errorLabel} exceeded its time limit.`));
    }, timeoutMs);
    const encodedScript = Buffer.from(script, "utf16le").toString("base64");
    try {
      child = spawner(executable, ["-NoProfile", "-NonInteractive", "-STA", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encodedScript], {
        shell: false, windowsHide: true, stdio: "ignore", env
      });
    } catch {
      finish(new ActionError("NOT_ALLOWED", `${errorLabel} could not start.`));
      return;
    }
    child.once("error", () => finish(new ActionError("NOT_ALLOWED", `${errorLabel} failed to start.`)));
    child.once("spawn", () => { spawned = true; });
    child.once("close", code => {
      if (!spawned || code !== 0) finish(new ActionError("NOT_ALLOWED", `${errorLabel} did not complete successfully.`));
      else finish(null);
    });
  });
}

/** Runs a fixed PowerShell script and captures bounded UTF-8 stdout without shell invocation. */
export function runFixedPowerShellCapture(
  spawner,
  executable,
  script,
  env,
  timeoutMs,
  maxBytes,
  errorLabel = "Windows action",
  mapExitError = null
) {
  return new Promise((resolve, reject) => {
    let child;
    let spawned = false;
    let settled = false;
    let size = 0;
    const chunks = [];
    const finish = (error, output) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(output);
    };
    const timer = setTimeout(() => {
      try { child?.kill?.(); } catch {}
      finish(new ActionError("TIMEOUT", `${errorLabel} exceeded its time limit.`));
    }, timeoutMs);
    const encodedScript = Buffer.from(script, "utf16le").toString("base64");

    try {
      child = spawner(executable, ["-NoProfile", "-NonInteractive", "-STA", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encodedScript], {
        shell: false, windowsHide: true, stdio: ["ignore", "pipe", "ignore"], env
      });
    } catch {
      finish(new ActionError("NOT_ALLOWED", `${errorLabel} could not start.`));
      return;
    }

    if (!child.stdout || typeof child.stdout.on !== "function") {
      try { child.kill?.(); } catch {}
      finish(new ActionError("NOT_ALLOWED", `${errorLabel} could not capture output safely.`));
      return;
    }
    child.stdout.on("data", chunk => {
      if (settled) return;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      if (size > maxBytes) {
        try { child.kill?.(); } catch {}
        finish(new ActionError("TOO_LARGE", `${errorLabel} output exceeds the allowed size.`));
        return;
      }
      chunks.push(buffer);
    });
    child.once("error", () => finish(new ActionError("NOT_ALLOWED", `${errorLabel} failed to start.`)));
    child.once("spawn", () => { spawned = true; });
    child.once("close", code => {
      if (!spawned || code !== 0) {
        const mapped = spawned && typeof mapExitError === "function" ? mapExitError(code) : null;
        finish(mapped || new ActionError("NOT_ALLOWED", `${errorLabel} did not complete successfully.`));
        return;
      }
      let output;
      try { output = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)); }
      catch {
        finish(new ActionError("BLOCKED", `${errorLabel} output could not be decoded safely.`));
        return;
      }
      finish(null, output);
    });
  });
}
