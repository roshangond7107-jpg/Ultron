import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("privacy panel exposes remembered permission list, revoke and clear controls", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(dashboard, /permissionCenterMount/);
  assert.match(dashboard, /refreshPermissions/);
  assert.match(dashboard, /clearAllPermissions/);
  assert.match(dashboard, /api\.revoke\(entry\.tool,entry\.scope\)/);
  assert.match(worker, /src\/app\/permission-prompt\.js/);
});
