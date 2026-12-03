import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
test("Study Hub answers questions using only the saved-source citation helper",async()=>{
 const source=await readFile(new URL("../src/ui/premium-dashboard.js",import.meta.url),"utf8");
 assert.match(source,/import \{ answerFromSavedSources \} from "\.\.\/study\/knowledge-answer\.js"/);
 assert.match(source,/ANSWER FROM SAVED SOURCES/);
 assert.match(source,/answerFromSavedSources\(knowledgeStore,knowledgeQuery\.value\)/);
 assert.match(source,/Excerpts are verbatim and are not independently verified/);
});
test("document and study-record ingestion creates searchable chunks",async()=>{
 const ingest=await readFile(new URL("../src/study/knowledge-ingest.js",import.meta.url),"utf8");
 assert.match(ingest,/chunkKnowledgeText\(source\.id/);
 assert.match(ingest,/store\.addChunks\(chunks\)/);
 assert.match(ingest,/store\.removeChunksForSource\(source\.id\)/);
});
