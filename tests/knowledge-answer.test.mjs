import test from "node:test";
import assert from "node:assert/strict";
import { answerFromSavedSources, formatCitationOnlyAnswer } from "../src/study/knowledge-answer.js";
const chunks=[
 {id:"c1",sourceId:"s1",chunkIndex:0,text:"Mitochondria produce ATP during cellular respiration.",pageNumber:4,startOffset:20,endOffset:72},
 {id:"c2",sourceId:"s2",chunkIndex:0,text:"Photosynthesis converts light energy into chemical energy.",pageNumber:2,startOffset:0,endOffset:58}
];
function makeStore(){
 return{
  listChunks:async()=>chunks,
  listEmbeddings:async()=>[],
  getSource:async id=>({id,title:id==="s1"?"Biology NCERT":"Plant Biology"})
 };
}
test("returns only verbatim saved-source excerpts with stable citation labels",async()=>{
 const result=await answerFromSavedSources(makeStore(),"mitochondria ATP");
 assert.equal(result.status,"evidence");
 assert.equal(result.citations.length,1);
 assert.equal(result.citations[0].label,"[S1]");
 assert.equal(result.citations[0].sourceTitle,"Biology NCERT");
 assert.equal(result.citations[0].pageNumber,4);
 assert.equal(result.citations[0].excerpt,chunks[0].text);
 assert.ok(result.answerText.includes("[S1] Biology NCERT · page 4"));
 assert.ok(result.answerText.includes("“"+chunks[0].text+"”"));
});
test("returns an explicit insufficient-evidence response when no saved chunk matches",async()=>{
 const result=await answerFromSavedSources(makeStore(),"quantum entanglement");
 assert.equal(result.status,"insufficient");
 assert.equal(result.citations.length,0);
 assert.equal(result.answerText,"I don't have enough evidence in your saved sources to answer this yet.");
});
test("semantic evidence must pass the configured threshold when lexical evidence is absent",async()=>{
 const store={...makeStore(),listEmbeddings:async()=>[
  {modelId:"model-1",chunkId:"c1",vector:[0,1]},
  {modelId:"model-1",chunkId:"c2",vector:[1,0]}
 ]};
 const result=await answerFromSavedSources(store,"unmatched phrase",{queryEmbedding:[1,0],modelId:"model-1",minSemanticScore:.7});
 assert.equal(result.status,"evidence");
 assert.deepEqual(result.citations.map(item=>item.chunkId),["c2"]);
});
test("formats no-citation answers as insufficient and validates thresholds",async()=>{
 assert.match(formatCitationOnlyAnswer([]),/not enough evidence/);
 await assert.rejects(()=>answerFromSavedSources(makeStore(),"ATP",{minSemanticScore:1.5}),/between 0 and 1/);
 await assert.rejects(()=>answerFromSavedSources({},"ATP"),/local knowledge store/);
});
