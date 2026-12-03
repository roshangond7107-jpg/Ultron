import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("mistake notebook links each topic to matching flashcards and can create one", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  const module = await readFile(new URL("../src/study/study-workspace.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(dashboard, /TOPIC FLASHCARDS/);
  assert.match(dashboard, /MAKE FLASHCARD/);
  assert.match(module, /relatedFlashcards:id/);
  assert.match(module, /createFlashcard:id/);
  assert.match(worker, /oracle-v\d+/);
});
