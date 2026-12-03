import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("settings panel offers explicit settings-only import and export", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(dashboard, /EXPORT SETTINGS/);
  assert.match(dashboard, /IMPORT SETTINGS/);
  assert.match(dashboard, /This changes preferences only/);
  assert.match(dashboard, /location\.reload\(\)/);
  assert.match(worker, /src\/ui\/settings-backup\.js/);
});
