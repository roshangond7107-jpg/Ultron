import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");

test("Study Hub imports the knowledge store and ingestion functions it uses", () => {
  assert.match(dashboard, /import \{ createKnowledgeStore \} from ["']\.\.\/study\/knowledge-store\.js["'];/);
  assert.match(dashboard, /import \{ ingestLink, ingestSavedDocument, ingestStudyRecords \} from ["']\.\.\/study\/knowledge-ingest\.js["'];/);
});

test("Study Hub imports and wires local knowledge retrieval", () => {
  assert.match(dashboard, /import \{ retrieveFromKnowledgeStore \} from ["']\.\.\/study\/knowledge-retrieval\.js["'];/);
  assert.match(dashboard, /SEARCH PERSONAL KNOWLEDGE/);
  assert.match(dashboard, /await retrieveFromKnowledgeStore\(knowledgeStore,knowledgeSearchInput\.value/);
});
