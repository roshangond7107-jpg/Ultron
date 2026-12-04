import test from "node:test";
import assert from "node:assert/strict";
import { minimalWindowsEnvironment } from "../agents/windows/src/util/windows-env.js";

test("child processes receive only required Windows environment keys and explicit action data", () => {
  const result = minimalWindowsEnvironment({
    SystemRoot: "C:\\Windows",
    PATH: "C:\\Windows\\System32",
    ORACLE_PAIRING_TOKEN: "should-not-pass",
    API_KEY: "should-not-pass"
  }, { ORACLE_SCREENSHOT_PATH: "C:\\Safe\\shot.png" });
  assert.deepEqual(result, {
    SystemRoot: "C:\\Windows",
    PATH: "C:\\Windows\\System32",
    ORACLE_SCREENSHOT_PATH: "C:\\Safe\\shot.png"
  });
  assert.equal("API_KEY" in result, false);
});
