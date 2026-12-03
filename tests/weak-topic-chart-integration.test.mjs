import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Study Hub renders an accessible weak-topic performance chart", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  const styles = await readFile(new URL("../src/ui/premium-dashboard.css", import.meta.url), "utf8");
  const module = await readFile(new URL("../src/study/study-workspace.js", import.meta.url), "utf8");
  assert.match(module, /weakTopicSummary/);
  assert.match(dashboard, /api\.weakTopicSummary\(\)/);
  assert.match(dashboard, /role","progressbar"/);
  assert.match(styles, /study-topic-track/);
});
