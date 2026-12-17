import { execFile as nodeExecFile } from "node:child_process";
import { createConnection } from "node:net";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { EXIT_CODES, startAgent } from "./server.js";
import { emergencyStopExists } from "./security/emergency-stop.js";
import { normalizeWindowsPath } from "./security/path-safety.js";
import { minimalWindowsEnvironment } from "./util/windows-env.js";

export const HKCU_RUN_KEY = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run";
export const STARTUP_VALUE_NAME = "ORACLEWindowsHelper";
export const DEFAULT_TRAY_SCRIPT_PATH = resolve(dirname(fileURLToPath(import.meta.url)), "../START-TRAY.ps1");

const ALLOWED_LAUNCHER_EXTENSIONS = new Set([".ps1", ".bat", ".cmd", ".exe"]);
const SAFE_VALUE_NAME_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;
const MAX_HEALTH_RESPONSE_BYTES = 64 * 1024;

function runExecFile(file, args, options = {}) {
  return new Promise((resolvePromise, rejectPromise) => {
    nodeExecFile(file, args, options, (error, stdout = "", stderr = "") => {
      if (error) {
        error.stdout = stdout;
        error.stderr = stderr;
        rejectPromise(error);
        return;
      }
      resolvePromise({ stdout, stderr });
    });
  });
}

function assertSafeRegistryOptions(registryKey, valueName) {
  if (typeof registryKey !== "string" || !registryKey.startsWith("HKCU\\") || /[\r\n\0"]/.test(registryKey)) {
    throw new Error('Login startup registry key must stay under "HKCU\\" without quotes or control characters.');
  }
  if (typeof valueName !== "string" || !SAFE_VALUE_NAME_PATTERN.test(valueName)) {
    throw new Error("Login startup value name must be 1 to 64 safe ASCII characters.");
  }
}

function isMissingRegistryEntryError(error) {
  const combined = `${error?.stderr || ""}\n${error?.stdout || ""}\n${error?.message || ""}`.toLowerCase();
  return combined.includes("unable to find the specified registry key or value");
}

function parseRegistryQueryOutput(stdout, valueName) {
  const lines = String(stdout || "").split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*(\S+)\s+REG_SZ\s+(.+?)\s*$/i);
    if (match && match[1].toLowerCase() === valueName.toLowerCase()) {
      return match[2];
    }
  }
  return null;
}

export function validateLoopbackEndpoint({ host = "127.0.0.1", port = 4317 } = {}) {
  if (host !== "127.0.0.1") {
    throw new Error('The helper endpoint host must be exactly "127.0.0.1".');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("The helper endpoint port must be an integer from 1 to 65535.");
  }
  return { host, port };
}

export function buildStartupRegistryCommand({ launcherPath = DEFAULT_TRAY_SCRIPT_PATH, hidden = true } = {}) {
  if (typeof launcherPath !== "string" || !launcherPath.trim()) {
    throw new Error("Launcher path is required.");
  }
  if (/[\r\n\0"]/.test(launcherPath)) {
    throw new Error("Launcher path cannot contain quotes or control characters.");
  }
  const normalized = normalizeWindowsPath(launcherPath);
  const extension = extname(normalized).toLowerCase();
  if (!ALLOWED_LAUNCHER_EXTENSIONS.has(extension)) {
    throw new Error("Launcher must be a .ps1, .bat, .cmd, or .exe file.");
  }
  if (extension === ".ps1") {
    const windowFlag = hidden ? " -WindowStyle Hidden" : "";
    return `powershell.exe -NoProfile -ExecutionPolicy Bypass -STA${windowFlag} -File "${normalized}"`;
  }
  return `"${normalized}"`;
}

export async function setLoginStartupEnabled({
  enabled,
  launcherPath = DEFAULT_TRAY_SCRIPT_PATH,
  hidden = true,
  platform = process.platform,
  execFileImpl = runExecFile,
  registryKey = HKCU_RUN_KEY,
  valueName = STARTUP_VALUE_NAME
} = {}) {
  if (typeof enabled !== "boolean") {
    throw new Error("enabled must be a boolean.");
  }
  if (platform !== "win32") {
    throw new Error("Windows login startup is only supported on win32.");
  }
  assertSafeRegistryOptions(registryKey, valueName);

  const execOptions = {
    env: minimalWindowsEnvironment(),
    timeout: 5000,
    windowsHide: true
  };

  if (enabled) {
    const command = buildStartupRegistryCommand({ launcherPath, hidden });
    await execFileImpl("reg.exe", ["add", registryKey, "/v", valueName, "/t", "REG_SZ", "/d", command, "/f"], execOptions);
    return { enabled: true, registryKey, valueName, command };
  }

  try {
    await execFileImpl("reg.exe", ["delete", registryKey, "/v", valueName, "/f"], execOptions);
  } catch (error) {
    if (!isMissingRegistryEntryError(error)) throw error;
  }
  return { enabled: false, registryKey, valueName, command: null };
}

export async function getLoginStartupStatus({
  platform = process.platform,
  execFileImpl = runExecFile,
  registryKey = HKCU_RUN_KEY,
  valueName = STARTUP_VALUE_NAME
} = {}) {
  if (platform !== "win32") {
    throw new Error("Windows login startup is only supported on win32.");
  }
  assertSafeRegistryOptions(registryKey, valueName);

  try {
    const result = await execFileImpl("reg.exe", ["query", registryKey, "/v", valueName], {
      env: minimalWindowsEnvironment(),
      timeout: 5000,
      windowsHide: true
    });
    const command = parseRegistryQueryOutput(result?.stdout, valueName);
    return { enabled: Boolean(command), registryKey, valueName, command };
  } catch (error) {
    if (isMissingRegistryEntryError(error)) {
      return { enabled: false, registryKey, valueName, command: null };
    }
    throw error;
  }
}

export async function checkHelperHealth({
  host = "127.0.0.1",
  port = 4317,
  timeoutMs = 2000,
  probe
} = {}) {
  const endpoint = validateLoopbackEndpoint({ host, port });
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30_000) {
    throw new Error("timeoutMs must be an integer between 1 and 30000.");
  }
  if (typeof probe === "function") {
    return probe({ host: endpoint.host, port: endpoint.port, timeoutMs });
  }

  return new Promise(resolvePromise => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;
    const socket = createConnection({ host: endpoint.host, port: endpoint.port });

    const finish = result => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolvePromise(result);
    };

    socket.setTimeout(timeoutMs);
    socket.on("connect", () => {
      socket.write(`GET /health HTTP/1.0\r\nHost: ${endpoint.host}:${endpoint.port}\r\nConnection: close\r\n\r\n`);
    });
    socket.on("data", chunk => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_HEALTH_RESPONSE_BYTES) {
        finish({ ok: false, statusCode: 0, data: null, error: "Health response exceeded size limit." });
        return;
      }
      chunks.push(chunk);
    });
    socket.on("timeout", () => {
      finish({ ok: false, statusCode: 0, data: null, error: "Health check timed out." });
    });
    socket.on("error", error => {
      finish({ ok: false, statusCode: 0, data: null, error: error?.code || error?.message || "Connection failed." });
    });
    socket.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      const separatorIndex = raw.indexOf("\r\n\r\n");
      const headerBlock = separatorIndex >= 0 ? raw.slice(0, separatorIndex) : raw;
      const bodyText = separatorIndex >= 0 ? raw.slice(separatorIndex + 4).trim() : "";
      const statusMatch = headerBlock.match(/^HTTP\/1\.[01]\s+(\d{3})/);
      const statusCode = statusMatch ? Number(statusMatch[1]) : 0;
      let parsed = null;
      if (bodyText) {
        try {
          parsed = JSON.parse(bodyText);
        } catch {
          finish({ ok: false, statusCode, data: null, error: "Invalid JSON in health response." });
          return;
        }
      }
      const ok = statusCode === 200 && parsed?.ok === true;
      finish({
        ok,
        statusCode,
        data: parsed,
        error: ok ? null : (statusCode ? `HTTP ${statusCode}` : "Empty health response.")
      });
    });
  });
}

function closeServerGracefully(server, timeoutMs) {
  return new Promise((resolvePromise, rejectPromise) => {
    if (!server || typeof server.close !== "function") {
      resolvePromise();
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      if (typeof server.closeAllConnections === "function") server.closeAllConnections();
      rejectPromise(new Error("Timed out waiting for graceful server shutdown."));
    }, timeoutMs);
    if (typeof timer.unref === "function") timer.unref();

    try {
      server.close(error => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (error) rejectPromise(error);
        else resolvePromise();
      });
      if (typeof server.closeIdleConnections === "function") {
        server.closeIdleConnections();
      }
    } catch (error) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      rejectPromise(error);
    }
  });
}

export function createHostSupervisor({
  startServer = startAgent,
  emergencyStop = emergencyStopExists,
  shutdownTimeoutMs = 5000,
  now = () => Date.now()
} = {}) {
  let state = "stopped";
  let starts = 0;
  let restarts = 0;
  let lastStartedAt = null;
  let lastStoppedAt = null;
  let lastError = null;
  let address = null;
  let activeServer = null;
  let inFlightStart = null;
  let inFlightStop = null;
  let inFlightRestart = null;

  function getState() {
    return Object.freeze({
      state,
      starts,
      restarts,
      lastStartedAt,
      lastStoppedAt,
      lastError,
      address: address ? { ...address } : null
    });
  }

  async function performStart(options) {
    state = starts > 0 && state === "restarting" ? "restarting" : "starting";
    try {
      const server = await startServer(options);
      activeServer = server;
      const serverAddress = typeof server?.address === "function" ? server.address() : null;
      address = serverAddress && typeof serverAddress === "object"
        ? { address: serverAddress.address || "127.0.0.1", port: serverAddress.port }
        : { address: "127.0.0.1", port: 4317 };
      starts += 1;
      lastStartedAt = new Date(now()).toISOString();
      lastError = null;
      state = "running";
      return getState();
    } catch (error) {
      activeServer = null;
      address = null;
      lastError = error?.message || "Failed to start helper.";
      state = "error";
      throw error;
    }
  }

  async function performStop(nextState = "stopped") {
    if (!activeServer) {
      if (state !== "restarting") state = nextState;
      address = null;
      return getState();
    }
    const serverToClose = activeServer;
    state = nextState === "restarting" ? "restarting" : "stopping";
    try {
      await closeServerGracefully(serverToClose, shutdownTimeoutMs);
      activeServer = null;
      address = null;
      lastStoppedAt = new Date(now()).toISOString();
      if (nextState !== "restarting") state = "stopped";
      return getState();
    } catch (error) {
      activeServer = null;
      address = null;
      lastError = error?.message || "Failed to stop helper cleanly.";
      state = "error";
      throw error;
    }
  }

  async function start(options = {}) {
    if (inFlightRestart) return inFlightRestart;
    if (inFlightStart) return inFlightStart;
    if (activeServer && state === "running") return getState();
    inFlightStart = performStart(options).finally(() => {
      inFlightStart = null;
    });
    return inFlightStart;
  }

  async function stop(reason = "requested") {
    if (inFlightStop) return inFlightStop;
    inFlightStop = (async () => {
      if (inFlightStart) {
        try {
          await inFlightStart;
        } catch {
          // If startup already failed, there is no server left to close.
        }
      }
      const snapshot = await performStop("stopped");
      return { ...snapshot, reason };
    })().finally(() => {
      inFlightStop = null;
    });
    return inFlightStop;
  }

  async function restart(options = {}) {
    if (inFlightRestart) return inFlightRestart;
    inFlightRestart = (async () => {
      if (inFlightStart) {
        try {
          await inFlightStart;
        } catch {
          // Ignore startup error before attempting fresh restart.
        }
      }
      state = "restarting";
      await performStop("restarting");
      restarts += 1;
      await performStart(options);
      return getState();
    })().finally(() => {
      inFlightRestart = null;
    });
    return inFlightRestart;
  }

  async function getHealthSnapshot({ port, timeoutMs = 2000, probe } = {}) {
    const emergencyStopped = typeof emergencyStop === "function" ? Boolean(await emergencyStop()) : false;
    const targetPort = Number.isInteger(port) ? port : address?.port;
    const endpointHealth = targetPort
      ? await checkHelperHealth({ host: "127.0.0.1", port: targetPort, timeoutMs, probe })
      : null;
    const snapshot = getState();
    return {
      ok: snapshot.state === "running" && !emergencyStopped && (endpointHealth ? endpointHealth.ok : true),
      supervisor: snapshot,
      emergencyStopped,
      endpointHealth
    };
  }

  function installSignalHandlers(processObject = process) {
    let handling = false;
    const onSignal = async () => {
      if (handling) return;
      handling = true;
      try {
        await stop("signal");
        processObject.exitCode = EXIT_CODES.OK;
      } catch {
        processObject.exitCode = EXIT_CODES.SERVER_ERROR;
      }
    };
    processObject.once("SIGINT", onSignal);
    processObject.once("SIGTERM", onSignal);
    return () => {
      processObject.removeListener("SIGINT", onSignal);
      processObject.removeListener("SIGTERM", onSignal);
    };
  }

  return Object.freeze({
    start,
    stop,
    restart,
    getState,
    getHealthSnapshot,
    installSignalHandlers
  });
}

async function runCli(argv) {
  const flag = argv[0];
  if (flag === "--health") {
    const portIndex = argv.indexOf("--port");
    const port = portIndex >= 0 ? Number(argv[portIndex + 1]) : 4317;
    const health = await checkHelperHealth({ port });
    process.stdout.write(`${JSON.stringify(health)}\n`);
    process.exitCode = health.ok ? EXIT_CODES.OK : 1;
    return;
  }
  if (flag === "--startup-status") {
    const status = await getLoginStartupStatus();
    process.stdout.write(`${JSON.stringify(status)}\n`);
    return;
  }
  if (flag === "--enable-startup") {
    const hidden = !argv.includes("--visible");
    const status = await setLoginStartupEnabled({ enabled: true, hidden });
    process.stdout.write(`${JSON.stringify(status)}\n`);
    return;
  }
  if (flag === "--disable-startup") {
    const status = await setLoginStartupEnabled({ enabled: false });
    process.stdout.write(`${JSON.stringify(status)}\n`);
    return;
  }
  if (flag === "--serve") {
    const supervisor = createHostSupervisor();
    supervisor.installSignalHandlers(process);
    const snapshot = await supervisor.start();
    process.stdout.write(`Windows host supervisor listening at http://127.0.0.1:${snapshot.address.port}\n`);
    return;
  }
  process.stderr.write("Usage: node agents/windows/src/host-lifecycle.js [--health [--port N] | --startup-status | --enable-startup | --disable-startup | --serve]\n");
  process.exitCode = EXIT_CODES.CONFIG_ERROR;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli(process.argv.slice(2)).catch(error => {
    process.stderr.write(`Host lifecycle command failed: ${error.message}\n`);
    process.exitCode = error.exitCode || EXIT_CODES.SERVER_ERROR;
  });
}
