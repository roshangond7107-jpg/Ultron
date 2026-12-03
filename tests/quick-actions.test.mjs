import test from "node:test";
import assert from "node:assert/strict";
import { addQuickAction, MAX_CUSTOM_QUICK_ACTIONS, normalizeQuickActions, removeQuickAction } from "../src/ui/quick-actions.js";
const allowedTabs=["systems","study","memory","activity","settings","diagnostics","privacy","tools"];

test("normalizes and adds a custom navigation action",()=>{
 const result=addQuickAction([],{id:"study-shortcut",label:"My Study Hub",tab:"study"},{allowedTabs});
 assert.deepEqual(result,[{id:"study-shortcut",label:"My Study Hub",tab:"study"}]);
});

test("rejects invalid tabs, duplicate labels and malformed IDs",()=>{
 assert.throws(()=>normalizeQuickActions([{id:"x",label:"Bad",tab:"shell"}],{allowedTabs}),/available workspace tab/);
 assert.throws(()=>normalizeQuickActions([{id:"x",label:"Study",tab:"study"},{id:"y",label:"study",tab:"settings"}],{allowedTabs}),/unique/);
 assert.throws(()=>normalizeQuickActions([{id:"bad id",label:"Bad",tab:"study"}],{allowedTabs}),/ID is invalid/);
});

test("enforces the 12-action limit and removes by ID",()=>{
 let actions=[];for(let i=0;i<MAX_CUSTOM_QUICK_ACTIONS;i++)actions=addQuickAction(actions,{id:"a"+i,label:"Action "+i,tab:"study"},{allowedTabs});
 assert.equal(actions.length,12);
 assert.throws(()=>addQuickAction(actions,{id:"last",label:"Last",tab:"study"},{allowedTabs}),/up to 12/);
 assert.equal(removeQuickAction(actions,"a0",{allowedTabs}).length,11);
});

test("does not mutate the existing list",()=>{
 const actions=[{id:"one",label:"One",tab:"study"}],before=actions.slice();
 addQuickAction(actions,{id:"two",label:"Two",tab:"settings"},{allowedTabs});
 assert.deepEqual(actions,before);
});
