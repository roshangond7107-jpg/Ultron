import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFile } from "node:fs/promises";
import { createApprovalManager } from "../agents/windows/src/security/approval-manager.js";
import { createAgentServer, EXIT_CODES } from "../agents/windows/src/server.js";
import {
  HKCU_RUN_KEY,
  STARTUP_VALUE_NAME,
  buildStartupRegistryCommand,
  checkHelperHealth,
  createHostSupervisor,
  getLoginStartupStatus,
  setLoginStartupEnabled,
  validateLoopbackEndpoint
} from "../agents/windows/src/host-lifecycle.js";

test("buildStartupRegistryCommand builds safe hidden PowerShell and direct executable commands", () => {
  assert.equal(
    buildStartupRegistryCommand({ launcherPath: "C:\\Safe\\Ultron\\agents\\windows\\START-TRAY.ps1", hidden: true }),
    'powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Hidden -File "C:\\Safe\\Ultron\\agents\\windows\\START-TRAY.ps1"'
  );
  assert.equal(
    buildStartupRegistryCommand({ launcherPath: "C:\\Safe\\Ultron\\agents\\windows\\START-TRAY.bat" }),
    '"C:\\Safe\\Ultron\\agents\\windows\\START-TRAY.bat"'
  );
  assert.throws(() => buildStartupRegistryCommand({ launcherPath: "relative\\START-TRAY.ps1" }), /absolute drive-letter/);
  assert.throws(() => buildStartupRegistryCommand({ launcherPath: 'C:\\Safe\\"bad".ps1' }), /quotes or control/);
  assert.throws(() => buildStartupRegistryCommand({ launcherPath: "C:\\Safe\\evil.vbs" }), /must be a \.ps1/);
});

test("login startup helpers manage HKCU Run registry entries without admin rights or shell", async () => {
  const calls = [];
  const fakeExec = async (file, args, options) => {
    calls.push({ file, args, options });
    if (args[0] === "query") {
      return {
        stdout: `\r\n${HKCU_RUN_KEY}\r\n    ${STARTUP_VALUE_NAME}    REG_SZ    powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Hidden -File "C:\\Safe\\START-TRAY.ps1"\r\n`,
        stderr: ""
      };
    }
    return { stdout: "The operation completed successfully.", stderr: "" };
  };

  const enabled = await setLoginStartupEnabled({
    enabled: true,
    platform: "win32",
    launcherPath: "C:\\Safe\\START-TRAY.ps1",
    execFileImpl: fakeExec
  });
  assert.equal(enabled.enabled, true);
  assert.equal(calls[0].file, "reg.exe");
  assert.deepEqual(calls[0].args, [
    "add",
    HKCU_RUN_KEY,
    "/v",
    STARTUP_VALUE_NAME,
    "/t",
    "REG_SZ",
    "/d",
    'powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Hidden -File "C:\\Safe\\START-TRAY.ps1"',
    "/f"
  ]);
  assert.equal(calls[0].options.windowsHide, true);

  const status = await getLoginStartupStatus({ platform: "win32", execFileImpl: fakeExec });
  assert.equal(status.enabled, true);
  assert.match(status.command, /START-TRAY\.ps1/);

  const missingExec = async (file, args) => {
    const error = new Error("reg failed");
    error.stderr = "ERROR: The system was unable to find the specified registry key or value.";
    throw error;
  };
  assert.deepEqual(
    await setLoginStartupEnabled({ enabled: false, platform: "win32", execFileImpl: missingExec }),
    { enabled: false, registryKey: HKCU_RUN_KEY, valueName: STARTUP_VALUE_NAME, command: null }
  );
  assert.deepEqual(
    await getLoginStartupStatus({ platform: "win32", execFileImpl: missingExec }),
    { enabled: false, registryKey: HKCU_RUN_KEY, valueName: STARTUP_VALUE_NAME, command: null }
  );

  await assert.rejects(
    setLoginStartupEnabled({
      enabled: true,
      platform: "win32",
      registryKey: "HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run",
      launcherPath: "C:\\Safe\\START-TRAY.ps1",
      execFileImpl: fakeExec
    }),
    /must stay under "HKCU\\"/
  );
  await assert.rejects(
    getLoginStartupStatus({ platform: "linux", execFileImpl: fakeExec }),
    /only supported on win32/
  );
});

test("validateLoopbackEndpoint and checkHelperHealth verify real server health and closed ports safely", async () => {
  assert.throws(() => validateLoopbackEndpoint({ host: "0.0.0.0", port: 4317 }), /127\.0\.0\.1/);
  assert.throws(() => validateLoopbackEndpoint({ host: "127.0.0.1", port: 70000 }), /integer from 1 to 65535/);

  const server = createAgentServer({
    token: "f".repeat(64),
    approvalManager: createApprovalManager({ levels: {}, dispatch: async () => null })
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  const healthy = await checkHelperHealth({ host: "127.0.0.1", port });
  assert.equal(healthy.ok, true);
  assert.equal(healthy.statusCode, 200);
  assert.equal(healthy.data?.ok, true);

  await new Promise(resolve => server.close(resolve));
  const offline = await checkHelperHealth({ host: "127.0.0.1", port });
  assert.equal(offline.ok, false);
  assert.equal(offline.statusCode, 0);
  assert.ok(offline.error);
});

test("createHostSupervisor manages start, health snapshot, clean restart, graceful shutdown, and signals", async () => {
  const servers = [];
  const startServer = async () => {
    const server = createAgentServer({
      token: "a".repeat(64),
      approvalManager: createApprovalManager({ levels: {}, dispatch: async () => null })
    });
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    servers.push(server);
    return server;
  };

  let stopFlag = false;
  const supervisor = createHostSupervisor({
    startServer,
    emergencyStop: async () => stopFlag,
    now: () => Date.UTC(2026, 0, 1, 0, 0, 0)
  });

  assert.equal(supervisor.getState().state, "stopped");

  const [s1, s2] = await Promise.all([supervisor.start(), supervisor.start()]);
  assert.equal(s1.starts, 1);
  assert.equal(s2.starts, 1);
  assert.equal(s1.state, "running");
  const firstPort = s1.address.port;

  const healthRunning = await supervisor.getHealthSnapshot();
  assert.equal(healthRunning.ok, true);
  assert.equal(healthRunning.emergencyStopped, false);
  assert.equal(healthRunning.endpointHealth?.ok, true);

  stopFlag = true;
  const healthEmergency = await supervisor.getHealthSnapshot();
  assert.equal(healthEmergency.ok, false);
  assert.equal(healthEmergency.emergencyStopped, true);
  stopFlag = false;

  const restarted = await supervisor.restart();
  assert.equal(restarted.state, "running");
  assert.equal(restarted.starts, 2);
  assert.equal(restarted.restarts, 1);
  assert.notEqual(restarted.address.port, firstPort);
  assert.equal(servers[0].listening, false);
  assert.equal(servers[1].listening, true);

  const fakeProcess = new EventEmitter();
  const detach = supervisor.installSignalHandlers(fakeProcess);
  fakeProcess.emit("SIGINT");
  await new Promise(resolve => setTimeout(resolve, 40));
  assert.equal(fakeProcess.exitCode, EXIT_CODES.OK);
  assert.equal(supervisor.getState().state, "stopped");
  assert.equal(servers[1].listening, false);
  detach();
});

test("host-lifecycle module contains no idle polling intervals", async () => {
  const source = await readFile(new URL("../agents/windows/src/host-lifecycle.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /setInterval\s*\(/);
});
