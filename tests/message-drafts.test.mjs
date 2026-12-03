import test from "node:test";
import assert from "node:assert/strict";
import { deleteMessageDraft, MAX_MESSAGE_DRAFTS, MESSAGE_DRAFTS_KEY, normalizeMessageDrafts, readMessageDrafts, saveMessageDraft } from "../src/ui/message-drafts.js";
function memoryStorage(){const values=new Map();return{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};}

test("saves and reloads message drafts locally in newest-first order",()=>{
 const storage=memoryStorage();let drafts=saveMessageDraft(storage,[],{id:"first",title:"First",content:"Hello"},{now:100});
 drafts=saveMessageDraft(storage,drafts,{id:"second",content:"Another message"},{now:200});
 assert.deepEqual(drafts.map(item=>item.id),["second","first"]);
 assert.deepEqual(readMessageDrafts(storage),drafts);
 assert.equal(storage.getItem(MESSAGE_DRAFTS_KEY),JSON.stringify(drafts));
});
test("updates an existing draft without duplicating its ID",()=>{
 const storage=memoryStorage();let drafts=saveMessageDraft(storage,[],{id:"one",content:"Old"},{now:100});
 drafts=saveMessageDraft(storage,drafts,{id:"one",content:"Updated"},{now:200});
 assert.equal(drafts.length,1);assert.equal(drafts[0].content,"Updated");assert.equal(drafts[0].createdAt,100);
});
test("deletes only the selected draft",()=>{
 const storage=memoryStorage();let drafts=saveMessageDraft(storage,[],{id:"one",content:"One"},{now:100});
 drafts=saveMessageDraft(storage,drafts,{id:"two",content:"Two"},{now:200});
 drafts=deleteMessageDraft(storage,drafts,"one");assert.deepEqual(drafts.map(item=>item.id),["two"]);
});
test("validates empty, oversized, duplicate and over-limit draft data",()=>{
 const storage=memoryStorage();assert.throws(()=>saveMessageDraft(storage,[],{content:" "}),/Write a message/);
 assert.throws(()=>saveMessageDraft(storage,[],{content:"x".repeat(10001)}),/10,000/);
 assert.throws(()=>normalizeMessageDrafts([{id:"x",content:"a"},{id:"x",content:"b"}]),/Duplicate/);
 assert.equal(MAX_MESSAGE_DRAFTS,50);
 assert.throws(()=>normalizeMessageDrafts(Array.from({length:51},(_,i)=>({id:"d"+i,content:"x"}))),/up to 50/);
});
test("returns an empty list for corrupt stored JSON",()=>{const storage=memoryStorage();storage.setItem(MESSAGE_DRAFTS_KEY,"{bad");assert.deepEqual(readMessageDrafts(storage),[]);});
\ntest("preserves the original creation time when editing a stored draft",()=>{const storage=memoryStorage();let drafts=saveMessageDraft(storage,[],{id:"one",content:"Original"},{now:100});drafts=saveMessageDraft(storage,drafts,{id:"one",content:"Edited"},{now:300});assert.equal(drafts[0].createdAt,100);assert.equal(drafts[0].updatedAt,300);});\n