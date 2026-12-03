import test from "node:test";
import assert from "node:assert/strict";
import { createKnowledgeStore } from "../src/study/knowledge-store.js";
import { chunkKnowledgeText } from "../src/study/knowledge-chunker.js";
function fakeIndexedDB(){
 const data=new Map();
 const db={
  objectStoreNames:{contains:name=>data.has(name)},
  createObjectStore(name){data.set(name,new Map());return{};},
  transaction(names){
   let pending=0;
   const tx={oncomplete:null,onerror:null,onabort:null,objectStore(name){const store=data.get(name);return{
    put:value=>request(()=>{store.set(value.id,structuredClone(value));return value.id;}),
    get:id=>request(()=>store.has(id)?structuredClone(store.get(id)):undefined),
    getAll:()=>request(()=>[...store.values()].map(value=>structuredClone(value))),
    delete:id=>request(()=>store.delete(id))
   };}};
   function request(operation){pending++;const req={};queueMicrotask(()=>{try{req.result=operation();req.onsuccess?.();}catch(error){req.error=error;req.onerror?.();tx.onerror?.();}finally{pending--;if(pending===0)queueMicrotask(()=>tx.oncomplete?.());}});return req;}
   return tx;
  }
 };
 return{open(){const req={};queueMicrotask(()=>{req.result=db;req.onupgradeneeded?.();req.onsuccess?.();});return req;}};
}
test("persists chunks with source references and ordered retrieval",async()=>{
 const store=createKnowledgeStore({indexedDB:fakeIndexedDB()});
 const source=await store.addSource({sourceType:"pdf",title:"Biology"});
 const chunks=chunkKnowledgeText(source.id,"[Page 1]\n"+("Mitochondria produce ATP in cells. ").repeat(30),{maxChunkChars:200});
 const saved=await store.addChunks(chunks);
 assert.equal(saved.length,chunks.length);
 assert.equal((await store.listChunks({sourceId:source.id})).length,chunks.length);
 assert.equal((await store.listChunks({sourceId:source.id,pageNumber:1})).length,chunks.length);
 await assert.rejects(()=>store.addChunks([{sourceId:"missing",chunkIndex:0,text:"No source"}]),/source not found/);
});
test("stores multiple model embeddings and removes only the selected model",async()=>{
 const store=createKnowledgeStore({indexedDB:fakeIndexedDB()});
 const source=await store.addSource({sourceType:"note",title:"Notes"});
 const [chunk]=await store.addChunks([{sourceId:source.id,chunkIndex:0,text:"A short chunk"}]);
 await store.addEmbedding({modelId:"model-a",chunkId:chunk.id,vector:[.1,.2,.3]});
 await store.addEmbedding({modelId:"model-b",chunkId:chunk.id,quantization:"int8",scale:.01,vector:[10,20,30]});
 assert.equal((await store.getEmbedding(chunk.id,"model-a")).dimensions,3);
 assert.equal((await store.listEmbeddings()).length,2);
 assert.equal(await store.removeEmbeddingsForModel("model-a"),1);
 assert.equal((await store.listEmbeddings()).length,1);
 await assert.rejects(()=>store.addEmbedding({modelId:"model-a",chunkId:"missing",vector:[1]}),/chunk not found/);
});
test("removes source chunks and their embeddings together",async()=>{
 const store=createKnowledgeStore({indexedDB:fakeIndexedDB()});
 const source=await store.addSource({sourceType:"txt",title:"Notes"});
 const [chunk]=await store.addChunks([{sourceId:source.id,chunkIndex:0,text:"A source chunk"}]);
 await store.addEmbedding({modelId:"model-a",chunkId:chunk.id,vector:[1,0]});
 assert.equal(await store.removeChunksForSource(source.id),1);
 assert.equal((await store.listChunks({sourceId:source.id})).length,0);
 assert.equal((await store.listEmbeddings()).length,0);
 assert.equal(await store.removeChunksForSource(source.id),0);
});
