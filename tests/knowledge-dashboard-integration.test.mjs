import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const panel = await readFile(new URL("../src/ui/study-hub-panel.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");

test("current Study Hub imports and wires the local knowledge store, ingestion and retrieval modules", () => {
  assert.match(panel, /import \{ createKnowledgeStore \} from ["']\.\.\/study\/knowledge-store\.js["'];/);
  assert.match(panel, /import \{ ingestStudyRecords \} from ["']\.\.\/study\/knowledge-ingest\.js["'];/);
  assert.match(panel, /import \{ retrieveFromKnowledgeStore \} from ["']\.\.\/study\/knowledge-retrieval\.js["'];/);
  assert.match(panel, /IMPORT SAVED STUDY DATA/);
  assert.match(panel, /SEARCH PERSONAL KNOWLEDGE/);
  assert.match(panel, /await retrieveFromKnowledgeStore\(knowledgeStore, knowledgeSearchInput\.value/);
});

test("all local knowledge modules are precached for offline Study Hub use", () => {
  for (const asset of [
    "src/study/knowledge-schema.js",
    "src/study/knowledge-store.js",
    "src/study/knowledge-chunker.js",
    "src/study/knowledge-ingest.js",
    "src/study/knowledge-retrieval.js"
  ]) assert.ok(worker.includes("'" + asset + "'"), asset + " must be available offline");
});
