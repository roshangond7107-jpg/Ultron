import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("onboarding is integrated into the workspace and cached offline", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  const styles = await readFile(new URL("../src/ui/premium-dashboard.css", import.meta.url), "utf8");
  assert.match(dashboard, /createOnboarding\(\)\.showIfNeeded\(\)/);
  assert.match(worker, /src\/ui\/onboarding\.js/);
  assert.match(styles, /oracle-onboarding/);
});
