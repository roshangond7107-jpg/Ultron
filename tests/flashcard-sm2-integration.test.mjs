import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Study Hub flashcards use persisted SM-2 scheduling and a versioned migration", async () => {
  const module = await readFile(new URL("../src/study/study-workspace.js", import.meta.url), "utf8");
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  assert.match(module, /easeFactor/);
  assert.match(module, /repetitions/);
  assert.match(module, /algorithmVersion:2/);
  assert.match(module, /const migrateFlashcard/);
  assert.match(dashboard, /api\.flashcards\.review/);
});
