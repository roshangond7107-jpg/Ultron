import test from "node:test";
import assert from "node:assert/strict";
import { createDocumentStore } from "../src/study/document-store.js";
function fakeIndexedDB(){const data=new Map();const db={objectStoreNames:{contains:name=>name==="documents"},createObjectStore(){return{};},transaction(){const tx={oncomplete:null,onerror:null,onabort:null,objectStore(){return{put:value=>request(()=>{data.set(value.id,structuredClone(value));return value.id;}),get:id=>request(()=>data.has(id)?structuredClone(data.get(id)):undefined),getAll:()=>request(()=>[...data.values()].map(value=>structuredClone(value))),delete:id=>request(()=>data.delete(id))};}};function request(operation){const req={};queueMicrotask(()=>{try{req.result=operation();req.onsuccess?.();tx.oncomplete?.();}catch(error){req.error=error;req.onerror?.();tx.onerror?.();}});return req;}return tx;}};return{seed(value){data.set(value.id,structuredClone(value));},open(){const req={};queueMicrotask(()=>{req.result=db;req.onupgradeneeded?.();req.onsuccess?.();});return req;}};}
test("stores extracted text in IndexedDB and retrieves it after recreating the store",async()=>{let now=1000;const idb=fakeIndexedDB(),a=createDocumentStore({indexedDB:idb,now:()=>now});await a.save({id:"pdf-1",name:"Biology.pdf",text:"Page one text",pageCount:3,pagesExtracted:3});now=2000;const b=createDocumentStore({indexedDB:idb,now:()=>now});const item=await b.get("pdf-1");assert.equal(item.text,"Page one text");assert.equal(item.pageCount,3);assert.equal(item.createdAt,1000);assert.equal(item.updatedAt,1000);});
test("lists metadata without loading extracted text and sorts newest first",async()=>{let now=1000;const store=createDocumentStore({indexedDB:fakeIndexedDB(),now:()=>now});await store.save({id:"a",name:"A.pdf",text:"large text"});now=2000;await store.save({id:"b",name:"B.pdf",text:"other text"});const rows=await store.list();assert.deepEqual(rows.map(x=>x.id),["b","a"]);assert.equal("text" in rows[0],false);});
test("updates an existing document while preserving its original creation time",async()=>{let now=100;const store=createDocumentStore({indexedDB:fakeIndexedDB(),now:()=>now});await store.save({id:"x",name:"First.pdf",text:"old"});now=200;await store.save({id:"x",name:"Updated.pdf",text:"new"});const item=await store.get("x");assert.equal(item.name,"Updated.pdf");assert.equal(item.text,"new");assert.equal(item.createdAt,100);assert.equal(item.updatedAt,200);});
test("removes saved text and reports missing records",async()=>{const store=createDocumentStore({indexedDB:fakeIndexedDB()});await store.save({id:"x",name:"X.pdf",text:"private extracted text"});assert.equal(await store.remove("x"),true);assert.equal(await store.get("x"),null);assert.equal(await store.remove("missing"),false);});
test("validates records and fails clearly when IndexedDB is unavailable",async()=>{const store=createDocumentStore({indexedDB:null});await assert.rejects(()=>store.save({id:"",name:"",text:""}),/id, name and extracted text/);await assert.rejects(()=>store.list(),/IndexedDB is unavailable/);});

test("persists page-referenced chunks beside the extracted text", async () => {
  const store = createDocumentStore({ indexedDB: fakeIndexedDB(), now: () => 500 });
  const pages = [
    { pageNumber: 4, text: "Cell structure and function." },
    { pageNumber: 5, text: "Mitochondria produce ATP." }
  ];
  const saved = await store.save({
    id: "study-pdf", name: "Biology.pdf", text: "[Page 4] ...",
    pages, pageCount: 5, pagesExtracted: 2
  });
  assert.equal(saved.chunkCount, 2);
  const chunks = await store.getChunks("study-pdf");
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].pageStart, 4);
  assert.equal(chunks[1].pageStart, 5);
  assert.deepEqual(chunks[0].pageNumbers, [4]);
  assert.equal((await store.list())[0].chunkCount, 2);
});

test("migrates older extracted text records into page-referenced chunks on read", async () => {
  const idb = fakeIndexedDB();
  idb.seed({
    id: "legacy-pdf", name: "Legacy.pdf",
    text: "\n[Page 3]\nFirst page text.\n[Page 4]\nSecond page text.",
    pageCount: 4, pagesExtracted: 2, complete: true, createdAt: 10, updatedAt: 20
  });
  const store = createDocumentStore({ indexedDB: idb });
  const chunks = await store.getChunks("legacy-pdf");
  assert.deepEqual(chunks.map(item => item.pageStart), [3, 4]);
  assert.equal((await store.get("legacy-pdf")).schemaVersion, 2);
});
