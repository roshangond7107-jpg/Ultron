import test from "node:test";
import assert from "node:assert/strict";
import { normalizeKnowledgeChunk, normalizeKnowledgeEmbedding } from "../src/study/knowledge-schema.js";
test("normalizes chunk offsets and page, slide and section locators",()=>{
 const chunk=normalizeKnowledgeChunk({sourceId:"source-1",chunkIndex:0,text:"Mitochondria produce ATP.",startOffset:12,endOffset:37,pageNumber:3,sectionName:"Cell respiration"});
 assert.equal(chunk.startOffset,12);
 assert.equal(chunk.endOffset,37);
 assert.equal(chunk.pageNumber,3);
 assert.equal(chunk.sectionName,"Cell respiration");
 assert.throws(()=>normalizeKnowledgeChunk({sourceId:"s",chunkIndex:-1,text:"bad"}),/non-negative/);
 assert.throws(()=>normalizeKnowledgeChunk({sourceId:"s",chunkIndex:0,text:"bad",startOffset:20,endOffset:10}),/cannot precede/);
});
test("stores normalized float32 embeddings with stable model/chunk IDs",()=>{
 const embedding=normalizeKnowledgeEmbedding({modelId:"minilm-q8",chunkId:"source-1-chunk-0",vector:[.1,.2,.3]});
 assert.equal(embedding.id,"minilm-q8::source-1-chunk-0");
 assert.equal(embedding.dimensions,3);
 assert.equal(embedding.quantization,"float32");
 assert.ok(embedding.vector instanceof Float32Array);
});
test("validates int8 vectors, scale, dimensions and finite values",()=>{
 const embedding=normalizeKnowledgeEmbedding({modelId:"multi-e5",chunkId:"c1",quantization:"int8",scale:.02,vector:new Int8Array([-10,0,10])});
 assert.ok(embedding.vector instanceof Int8Array);
 assert.equal(embedding.scale,.02);
 assert.throws(()=>normalizeKnowledgeEmbedding({modelId:"m",chunkId:"c",quantization:"int8",scale:0,vector:[1]}),/scale must be positive/);
 assert.throws(()=>normalizeKnowledgeEmbedding({modelId:"m",chunkId:"c",vector:[1,2],dimensions:3}),/dimensions do not match/);
 assert.throws(()=>normalizeKnowledgeEmbedding({modelId:"m",chunkId:"c",vector:[NaN]}),/finite numbers/);
});
