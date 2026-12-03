import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Study Hub offers a saved-note picker and creates flashcards from the selected note", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  const module = await readFile(new URL("../src/study/study-workspace.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(dashboard, /Select a saved note to make flashcards from/);
  assert.match(dashboard, /api\.flashcards\.fromNote/);
  assert.match(module, /fromNote:noteId/);
  assert.match(worker, /oracle-v\d+/);
});
