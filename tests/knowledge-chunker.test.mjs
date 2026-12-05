import test from "node:test";
import assert from "node:assert/strict";
import { chunkKnowledgeText } from "../src/study/knowledge-chunker.js";
test("splits long text into bounded overlapping chunks with exact source offsets",()=>{
 const text="A".repeat(400)+" "+"B".repeat(400)+" "+"C".repeat(400);
 const chunks=chunkKnowledgeText("source-1",text,{maxChunkChars:300,overlap:40});
 assert.ok(chunks.length>1);
 assert.ok(chunks.every(item=>item.text.length<=300));
 assert.ok(chunks.every(item=>text.slice(item.startOffset,item.endOffset)===item.text));
 assert.ok(chunks[1].startOffset<chunks[0].endOffset);
});
test("preserves PDF page, PPTX slide and spreadsheet sheet locators",()=>{
 const text="[Page 2]\nMitochondria produce ATP in cells. [Slide 3]\nThe slide describes the project goals and timeline. [Sheet: Budget]\nThe budget lists costs and planned expenses.";
 const chunks=chunkKnowledgeText("source-2",text);
 assert.ok(chunks.some(item=>item.pageNumber===2));
 assert.ok(chunks.some(item=>item.slideNumber===3));
 assert.ok(chunks.some(item=>item.sectionName==="Budget"));
});
test("preserves Markdown headings, repeated paragraphs and CRLF offsets",()=>{
 const text="# Biology\r\n\r\nCell membrane controls transport.\r\n\r\n# Chemistry\r\n\r\nMolecules contain atoms and bonds.";
 const chunks=chunkKnowledgeText("source-3",text,{maxChunkChars:200});
 assert.ok(chunks.some(item=>item.sectionName==="Biology"));
 assert.ok(chunks.some(item=>item.sectionName==="Chemistry"));
 assert.ok(chunks.every(item=>text.slice(item.startOffset,item.endOffset)===item.text));
});
test("rejects missing source IDs, excessive source size and chunk overflow",()=>{
 assert.throws(()=>chunkKnowledgeText("","text"),/source ID/);
 assert.throws(()=>chunkKnowledgeText("s","x".repeat(20),{maxSourceChars:10}),/configured chunking limit/);
 assert.throws(()=>chunkKnowledgeText("s","x".repeat(1000),{maxChunkChars:200,maxChunks:1}),/chunk safety limit/);
});
