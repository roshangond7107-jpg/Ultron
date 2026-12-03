import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("settings panel exposes display theme and text size controls", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  const styles = await readFile(new URL("../src/ui/premium-dashboard.css", import.meta.url), "utf8");
  assert.match(dashboard, /Display theme/);
  assert.match(dashboard, /Text size/);
  assert.match(worker, /src\/ui\/display-preferences\.js/);
  assert.match(styles, /data-ui-theme="high-contrast"/);
});
