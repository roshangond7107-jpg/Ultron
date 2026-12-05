import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Study Hub imports every knowledge service it invokes", async () => {
  const source = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  assert.match(source, /import \{ createKnowledgeStore \} from "\.\.\/study\/knowledge-store\.js";/);
  assert.match(source, /import \{ ingestLink, ingestSavedDocument, ingestStudyRecords \} from "\.\.\/study\/knowledge-ingest\.js";/);
  assert.match(source, /import \{ retrieveFromKnowledgeStore \} from "\.\.\/study\/knowledge-retrieval\.js";/);
  assert.match(source, /retrieveFromKnowledgeStore\(knowledgeStore/);
  assert.match(source, /ingestSavedDocument\(knowledgeStore/);
  assert.match(source, /ingestStudyRecords\(knowledgeStore/);
  assert.match(source, /ingestLink\(knowledgeStore/);
});
