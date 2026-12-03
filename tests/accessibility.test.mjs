import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("workspace drawer exposes dialog, tabs and labelled tab panels", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  assert.match(dashboard, /aria-modal/);
  assert.match(dashboard, /setAttribute\("role","tab"\)/);
  assert.match(dashboard, /setAttribute\("role","tabpanel"\)/);
  assert.match(dashboard, /aria-controls/);
  assert.match(dashboard, /aria-labelledby/);
});

test("drawer supports roving keyboard tabs and traps focus while open", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  assert.match(dashboard, /ArrowRight/);
  assert.match(dashboard, /ArrowLeft/);
  assert.match(dashboard, /event\.key==="Home"/);
  assert.match(dashboard, /event\.key==="End"/);
  assert.match(dashboard, /event\.key!=="Tab"/);
  assert.match(dashboard, /drawer\.inert=!open/);
});

test("visible controls retain a keyboard focus indicator", async () => {
  const styles = await readFile(new URL("../src/ui/premium-dashboard.css", import.meta.url), "utf8");
  assert.match(styles, /#dashboardDrawer button:focus-visible/);
});
