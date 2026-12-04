import test from "node:test";
import assert from "node:assert/strict";
import { runStartupSelfCheck } from "../agents/windows/src/security/startup-check.js";
import { emergencyStopExists } from "../agents/windows/src/security/emergency-stop.js";
import { validateConfig } from "../agents/windows/src/config.js";

const config = validateConfig({ host: "127.0.0.1", port: 4317 });
const token = "d".repeat(64);

test("startup self-check accepts valid config, token and existing approved folders", async () => {
  const result = await runStartupSelfCheck({
    config, token, approvedFolders: ["C:\\Safe"],
    fs: { stat: async () => ({ isDirectory: () => true }) }
  });
  assert.deepEqual(result, { ok: true, foldersChecked: 1, tokenPresent: true });
});

test("startup self-check fails closed for missing token or folder", async () => {
  await assert.rejects(runStartupSelfCheck({ config, token: "", approvedFolders: [] }), /token is missing/);
  await assert.rejects(runStartupSelfCheck({
    config, token, approvedFolders: ["C:\\Missing"],
    fs: { stat: async () => { throw new Error("missing"); } }
  }), /folder entry 1 is missing/);
});

test("startup self-check rejects an approved path that is not a directory", async () => {
  await assert.rejects(runStartupSelfCheck({
    config, token, approvedFolders: ["C:\\Safe\\file.txt"],
    fs: { stat: async () => ({ isDirectory: () => false }) }
  }), /not a directory/);
});

test("emergency stop detects file presence and fails closed on unknown errors", async () => {
  assert.equal(await emergencyStopExists({ path: "stop", access: async () => {} }), true);
  assert.equal(await emergencyStopExists({ path: "stop", access: async () => { throw Object.assign(new Error("missing"), { code: "ENOENT" }); } }), false);
  assert.equal(await emergencyStopExists({ path: "stop", access: async () => { throw new Error("permission"); } }), true);
});

test("startup self-check validates screenshot folder containment and existence", async () => {
  const screenshotConfig = validateConfig({ host: "127.0.0.1", port: 4317, screenshotsFolder: "C:\\\\Safe\\\\Screenshots" });
  await assert.rejects(runStartupSelfCheck({
    config: screenshotConfig, token, approvedFolders: ["C:\\\\Other"],
    fs: { stat: async () => ({ isDirectory: () => true }) }
  }), /outside approved folders/);
  await assert.rejects(runStartupSelfCheck({
    config: screenshotConfig, token, approvedFolders: ["C:\\\\Safe"],
    fs: { stat: async path => {
      if (path.endsWith("Screenshots")) throw new Error("missing");
      return { isDirectory: () => true };
    } }
  }), /screenshots folder is missing/);
});
