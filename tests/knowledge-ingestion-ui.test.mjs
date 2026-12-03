import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
test("Study Hub exposes an explicit local study-data import action",async()=>{
 const source=await readFile(new URL("../src/ui/premium-dashboard.js",import.meta.url),"utf8");
 assert.match(source,/IMPORT SAVED STUDY DATA/);
 assert.match(source,/ingestSavedDocument\(knowledgeStore,doc\)/);
 assert.match(source,/ingestStudyRecords\(knowledgeStore/);
 assert.match(source,/All imported claims remain Unknown until verified/);
});
test("Study Hub exposes safe user-supplied link saving without fetching pages",async()=>{
 const source=await readFile(new URL("../src/ui/premium-dashboard.js",import.meta.url),"utf8");
 const ingest=await readFile(new URL("../src/study/knowledge-ingest.js",import.meta.url),"utf8");
 assert.match(source,/SAVE LINK AS SOURCE/);
 assert.match(source,/ingestLink\(knowledgeStore/);
 assert.match(ingest,/Only valid HTTP or HTTPS links can be saved/);
 assert.doesNotMatch(ingest,/\bfetch\s*\(/);
});
test("dashboard explicitly imports the knowledge store and ingestion helpers",async()=>{
 const source=await readFile(new URL("../src/ui/premium-dashboard.js",import.meta.url),"utf8");
 assert.match(source,/import \{ createKnowledgeStore \} from "\.\.\/study\/knowledge-store\.js"/);
 assert.match(source,/import \{ ingestLink, ingestSavedDocument, ingestStudyRecords \} from "\.\.\/study\/knowledge-ingest\.js"/);
});
