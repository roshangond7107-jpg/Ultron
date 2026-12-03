import test from "node:test";
import assert from "node:assert/strict";
import { addDraft, MAX_LOCAL_DRAFTS, normalizeDraftHistory, removeDraft, updateDraft } from "../src/ui/draft-history.js";

test("adds and sorts local drafts by most recently updated",()=>{
 const first=addDraft([],{id:"draft-1",title:"Biology follow-up",body:"Review respiration notes.",createdAt:1,updatedAt:1});
 const second=addDraft(first,{id:"draft-2",title:"Chemistry question",body:"Ask about equilibrium.",createdAt:2,updatedAt:2});
 assert.equal(second[0].id,"draft-2");
 assert.equal(second.length,2);
});

test("updates a draft while preserving its creation time",()=>{
 const initial=[{id:"draft-1",title:"Old title",body:"Old text",createdAt:10,updatedAt:10}];
 const updated=updateDraft(initial,"draft-1",{title:"New title",body:"New text"},{now:()=>20});
 assert.equal(updated[0].title,"New title");
 assert.equal(updated[0].createdAt,10);
 assert.equal(updated[0].updatedAt,20);
});

test("removes drafts and does not mutate the original list",()=>{
 const original=[{id:"draft-1",title:"A",body:"Message A",createdAt:1,updatedAt:1},{id:"draft-2",title:"B",body:"Message B",createdAt:2,updatedAt:2}];
 const result=removeDraft(original,"draft-1");
 assert.equal(result.length,1);
 assert.equal(original.length,2);
});

test("validates draft size, IDs and history cap",()=>{
 assert.throws(()=>normalizeDraftHistory([{id:"bad id",title:"Title",body:"Text"}]),/ID is invalid/);
 assert.throws(()=>normalizeDraftHistory([{id:"x",title:"",body:"Text"}]),/titles/);
 let drafts=[];for(let i=0;i<MAX_LOCAL_DRAFTS;i++)drafts=addDraft(drafts,{id:"d"+i,title:"Draft "+i,body:"Text "+i});
 assert.equal(drafts.length,50);
 assert.throws(()=>addDraft(drafts,{id:"last",title:"Last",body:"Text"}),/50 entries/);
});
