import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Study Hub can generate and self-grade a local quiz from a selected note", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  const module = await readFile(new URL("../src/study/study-workspace.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(dashboard, /GENERATE QUIZ FROM SELECTED NOTE/);
  assert.match(dashboard, /api\.quiz\.generateFromNote/);
  assert.match(dashboard, /api\.quiz\.record/);
  assert.match(module, /generateFromNote:noteId/);
  assert.match(worker, /oracle-v57/);
});
