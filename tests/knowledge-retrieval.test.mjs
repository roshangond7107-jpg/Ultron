import test from "node:test";
import assert from "node:assert/strict";
import { retrieveFromKnowledgeStore, retrieveKnowledgeChunks } from "../src/study/knowledge-retrieval.js";
const chunks=[
 {id:"c1",sourceId:"s1",chunkIndex:0,text:"Mitochondria produce ATP during cellular respiration.",pageNumber:2},
 {id:"c2",sourceId:"s1",chunkIndex:1,text:"Photosynthesis converts light energy into chemical energy.",pageNumber:3},
 {id:"c3",sourceId:"s2",chunkIndex:0,text:"Cell membranes regulate transport into and out of cells.",pageNumber:1}
];
test("ranks relevant chunks with local BM25 keyword retrieval",()=>{
 const result=retrieveKnowledgeChunks("mitochondria ATP",chunks);
 assert.equal(result.method,"lexical");
 assert.equal(result.results[0].chunkId,"c1");
 assert.deepEqual(result.results[0].matchedTerms,["atp","mitochondria"]);
 assert.equal(result.results[0].pageNumber,2);
});
test("uses model-matched embeddings when a query vector is supplied",()=>{
 const result=retrieveKnowledgeChunks("cellular energy",chunks,{
  queryEmbedding:[1,0],
  modelId:"mini-multilingual",lexicalWeight:.3,semanticWeight:.7,
  embeddings:[
   {modelId:"mini-multilingual",chunkId:"c1",vector:new Float32Array([1,0])},
   {modelId:"mini-multilingual",chunkId:"c2",vector:new Float32Array([0,1])},
   {modelId:"other-model",chunkId:"c3",vector:new Float32Array([1,0])}
  ]
 });
 assert.equal(result.method,"hybrid");
 assert.equal(result.modelId,"mini-multilingual");
 assert.equal(result.results[0].chunkId,"c1");
 assert.equal(result.results[0].semanticScore,1);
 assert.equal(result.results.find(item=>item.chunkId==="c3").semanticScore,null);
});
test("combines lexical and semantic relevance without requiring embeddings for every chunk",()=>{
 const result=retrieveKnowledgeChunks("ATP",chunks,{
  queryEmbedding:[1,0],modelId:"m",lexicalWeight:.7,semanticWeight:.3,
  embeddings:[{modelId:"m",chunkId:"c2",vector:[1,0]}]
 });
 const c1=result.results.find(item=>item.chunkId==="c1");
 const c2=result.results.find(item=>item.chunkId==="c2");
 assert.ok(c1.lexicalScore>0);
 assert.equal(c1.semanticScore,null);
 assert.equal(c2.semanticScore,1);
 assert.ok(c2.score>0);
});
test("supports Hindi and mixed-script search tokens",()=>{
 const result=retrieveKnowledgeChunks("माइटोकॉन्ड्रिया ऊर्जा",[
  {id:"hi",sourceId:"s",chunkIndex:0,text:"माइटोकॉन्ड्रिया कोशिका में ऊर्जा बनाता है।"},
  {id:"en",sourceId:"s",chunkIndex:1,text:"Photosynthesis uses light energy."}
 ]);
 assert.equal(result.results[0].chunkId,"hi");
 assert.ok(result.results[0].matchedTerms.includes("माइटोकॉन्ड्रिया"));
});
test("retrieves directly from the local knowledge store",async()=>{
 const store={listAccessibleChunks:async options=>{assert.equal(options.principal,"assistant");assert.equal(options.capability,"search");return chunks;},listEmbeddings:async()=>[]};
 const result=await retrieveFromKnowledgeStore(store,"photosynthesis");
 assert.equal(result.results[0].chunkId,"c2");
});
test("validates queries, weights, vector dimensions and bounded results",()=>{
 assert.throws(()=>retrieveKnowledgeChunks("",chunks),/search query/);
 assert.throws(()=>retrieveKnowledgeChunks("!!!",chunks),/searchable words/);
 assert.throws(()=>retrieveKnowledgeChunks("ATP",chunks,{lexicalWeight:0,semanticWeight:0}),/at least one/);
 assert.throws(()=>retrieveKnowledgeChunks("ATP",chunks,{queryEmbedding:[1],modelId:"m",embeddings:[{modelId:"m",chunkId:"c1",vector:[1,2]}]}),/dimensions must match/);
 const many=Array.from({length:60},(_,index)=>({id:"x"+index,sourceId:"s",chunkIndex:index,text:"ATP study notes"}));
 assert.equal(retrieveKnowledgeChunks("ATP",many,{limit:500}).results.length,50);
});

test("dequantizes stored int8 vectors with their recorded scale",()=>{const result=retrieveKnowledgeChunks("ATP",chunks,{queryEmbedding:[1,0],modelId:"q8-model",embeddings:[{modelId:"q8-model",chunkId:"c1",vector:new Int8Array([100,0]),quantization:"int8",scale:.01}]});assert.equal(result.method,"hybrid");assert.equal(result.results.find(item=>item.chunkId==="c1").semanticScore,1);});

test("requires permission-filtered chunk access from the store",async()=>{await assert.rejects(()=>retrieveFromKnowledgeStore({listChunks:async()=>chunks},"ATP"),/collection permission support/);});
test("passes an explicit principal and capability to the permission filter",async()=>{let received;const store={listAccessibleChunks:async options=>{received=options;return chunks;},listEmbeddings:async()=>[]};await retrieveFromKnowledgeStore(store,"ATP",{principal:"search",capability:"search",sourceId:"s1"});assert.deepEqual(received,{principal:"search",capability:"search",sourceId:"s1"});});
