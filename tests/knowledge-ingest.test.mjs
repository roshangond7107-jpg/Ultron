import test from "node:test";
import assert from "node:assert/strict";
import { createKnowledgeStore } from "../src/study/knowledge-store.js";
import { ingestLink, ingestSavedDocument, ingestStudyRecords } from "../src/study/knowledge-ingest.js";
function fakeIndexedDB(){const stores=new Map();const db={objectStoreNames:{contains:name=>stores.has(name)},createObjectStore(name){stores.set(name,new Map());return{};},transaction(names){const tx={oncomplete:null,onerror:null,onabort:null,objectStore(name){const data=stores.get(name);return{put:value=>request(()=>{data.set(value.id,structuredClone(value));return value.id;}),get:id=>request(()=>data.has(id)?structuredClone(data.get(id)):undefined),getAll:()=>request(()=>[...data.values()].map(value=>structuredClone(value))),delete:id=>request(()=>data.delete(id))};}};function request(fn){const req={};queueMicrotask(()=>{try{req.result=fn();req.onsuccess?.();tx.oncomplete?.();}catch(error){req.error=error;req.onerror?.();tx.onerror?.();}});return req;}return tx;}};return{open(){const req={};queueMicrotask(()=>{req.result=db;req.onupgradeneeded?.();req.onsuccess?.();});return req;}};}
test("ingests saved documents as unknown source-backed references",async()=>{const store=createKnowledgeStore({indexedDB:fakeIndexedDB()});const doc={id:"pdf-1",name:"Biology.pdf",fileType:"pdf",text:"Mitochondria produce ATP.",pageCount:4,chunkCount:2};const result=await ingestSavedDocument(store,doc);assert.equal(result.source.sourceType,"pdf");assert.equal(result.item.truthState,"unknown");assert.equal(result.item.sourceId,result.source.id);assert.equal(result.chunksAdded,1);assert.equal((await store.listChunks({sourceId:result.source.id})).length,1);assert.equal(result.truncated,false);});
test("re-ingesting the same saved document is idempotent",async()=>{const store=createKnowledgeStore({indexedDB:fakeIndexedDB()});const doc={id:"note-2",name:"Notes.txt",fileType:"txt",text:"Cell biology"};await ingestSavedDocument(store,doc);await ingestSavedDocument(store,doc);assert.equal((await store.listSources()).length,1);assert.equal((await store.listItems()).length,1);});
test("ingests notes, lessons, mistakes and tasks without marking them verified",async()=>{const store=createKnowledgeStore({indexedDB:fakeIndexedDB()});const result=await ingestStudyRecords(store,{notes:[{id:"n1",title:"Biology",body:"Cell membrane notes",tags:["NEET"]}],lessons:[{id:"l1",title:"Respiration",content:"ATP lesson"}],mistakes:[{id:"m1",question:"What is ATP?",correctAnswer:"Energy carrier",topic:"Biology"}],tasks:[{id:"t1",title:"Revise cells",priority:"high",done:false}]});assert.deepEqual(result,{sourcesAdded:4,itemsAdded:4,chunksAdded:4});assert.equal((await store.listChunks()).length,4);assert.equal((await store.listItems({truthState:"verified"})).length,0);assert.equal((await store.listItems({truthState:"unknown"})).length,4);});
test("stores safe HTTP links without fetching page contents",async()=>{const store=createKnowledgeStore({indexedDB:fakeIndexedDB()});const result=await ingestLink(store,{url:"https://example.org/biology",title:"Biology resource"});assert.equal(result.source.uri,"https://example.org/biology");assert.equal(result.contentFetched,false);assert.equal(result.item.truthState,"unknown");await assert.rejects(()=>ingestLink(store,{url:"javascript:alert(1)"}),/HTTP or HTTPS/);});

test("re-importing shorter source text removes stale chunks and their embeddings",async()=>{
 const store=createKnowledgeStore({indexedDB:fakeIndexedDB()});
 const original={id:"refresh-1",name:"Biology.txt",fileType:"txt",text:"Mitochondria produce ATP during cellular respiration. ".repeat(100)};
 const first=await ingestSavedDocument(store,original);
 const initial=await store.listChunks({sourceId:first.source.id});
 assert.ok(initial.length>1);
 await store.addEmbedding({modelId:"test-model",chunkId:initial[1].id,vector:[1,0]});
 await ingestSavedDocument(store,{...original,text:"Short revised note."});
 const refreshed=await store.listChunks({sourceId:first.source.id});
 assert.equal(refreshed.length,1);
 assert.equal(refreshed[0].text,"Short revised note.");
 assert.equal((await store.listEmbeddings()).length,0);
});
