import test from "node:test";
import assert from "node:assert/strict";
import {
 KNOWLEDGE_RETRIEVAL_EVAL_CHUNKS,
 KNOWLEDGE_RETRIEVAL_EVAL_SET,
 evaluateKnowledgeRetrieval
} from "../src/study/knowledge-evaluation.js";

test("provides exactly 50 unique retrieval questions with explicit relevant chunks",()=>{
 assert.equal(KNOWLEDGE_RETRIEVAL_EVAL_SET.length,50);
 assert.equal(KNOWLEDGE_RETRIEVAL_EVAL_CHUNKS.length,50);
 assert.equal(new Set(KNOWLEDGE_RETRIEVAL_EVAL_SET.map(item=>item.id)).size,50);
 assert.deepEqual(KNOWLEDGE_RETRIEVAL_EVAL_SET.map(item=>item.id).sort(),KNOWLEDGE_RETRIEVAL_EVAL_CHUNKS.map(item=>item.id).sort());
 for(const item of KNOWLEDGE_RETRIEVAL_EVAL_SET){assert.ok(item.query.length>5);assert.ok(item.expectedChunkIds.length>0);}
});

test("covers English, Hindi and Hinglish retrieval queries",()=>{
 const languages=new Set(KNOWLEDGE_RETRIEVAL_EVAL_SET.map(item=>item.language));
 assert.deepEqual([...languages].sort(),["en","hi","hinglish"]);
 assert.ok(KNOWLEDGE_RETRIEVAL_EVAL_SET.filter(item=>item.language==="en").length>=15);
 assert.ok(KNOWLEDGE_RETRIEVAL_EVAL_SET.filter(item=>item.language==="hi").length>=15);
 assert.ok(KNOWLEDGE_RETRIEVAL_EVAL_SET.filter(item=>item.language==="hinglish").length>=15);
});

test("runs a deterministic lexical evaluation and reports ranking metrics",()=>{
 const report=evaluateKnowledgeRetrieval();
 assert.equal(report.queryCount,50);
 assert.equal(report.limit,5);
 assert.equal(report.metrics.hitAtK,1, "Unresolved queries: "+report.unresolvedQueryIds.join(", "));
 assert.equal(report.metrics.recallAtK,1);
 assert.ok(report.metrics.hitAt1>=.9);
 assert.ok(report.metrics.meanReciprocalRank>=.9);
 assert.equal(report.results.length,50);
 assert.equal(report.byLanguage.en.queryCount+report.byLanguage.hi.queryCount+report.byLanguage.hinglish.queryCount,50);
});

test("supports custom cutoffs and an injected retrieval function",()=>{
 const dataset=[{id:"q1",query:"ATP",language:"en",expectedChunkIds:["target"]},{id:"q2",query:"DNA",language:"en",expectedChunkIds:["other"]}];
 const chunks=[{id:"target",sourceId:"s",chunkIndex:0,text:"ATP synthesis"},{id:"other",sourceId:"s",chunkIndex:1,text:"DNA replication"}];
 const report=evaluateKnowledgeRetrieval({dataset,chunks,limit:1,retrieve:(query,corpus,options)=>({method:"fixture",results:[{chunkId:query==="ATP"?"target":"other"}].slice(0,options.limit)})});
 assert.equal(report.metrics.hitAt1,1);
 assert.equal(report.metrics.meanReciprocalRank,1);
 assert.equal(report.results[0].method,"fixture");
});

test("rejects malformed evaluation input",()=>{
 assert.throws(()=>evaluateKnowledgeRetrieval({dataset:[],chunks:[]}),/cannot be empty/);
 assert.throws(()=>evaluateKnowledgeRetrieval({dataset:[{id:"bad",query:"",expectedChunkIds:[]}],chunks:[]}),/needs an ID/);
 assert.throws(()=>evaluateKnowledgeRetrieval({dataset:KNOWLEDGE_RETRIEVAL_EVAL_SET,chunks:[],retrieve:null}),/retrieval function/);
});
