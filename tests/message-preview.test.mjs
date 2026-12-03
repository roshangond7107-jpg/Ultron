import test from "node:test";
import assert from "node:assert/strict";
import { buildMessagePreview, confirmMessagePreview, isMessageSendEnabled } from "../src/ui/message-preview.js";

test("creates a local-only message preview",()=>{
 const preview=buildMessagePreview("sample-recipient","Hello, this is a preview.");
 assert.equal(preview.recipient,"sample-recipient");assert.equal(preview.message,"Hello, this is a preview.");
 assert.equal(preview.confirmed,false);assert.equal(preview.sendEnabled,false);assert.equal(preview.status,"waiting-for-A-102");
});
test("requires explicit preview confirmation but never enables sending",()=>{
 const preview=buildMessagePreview("sample-recipient","Review this message.");
 const confirmed=confirmMessagePreview(preview,true);
 assert.equal(confirmed.confirmed,true);assert.equal(confirmed.sendEnabled,false);assert.equal(isMessageSendEnabled(),false);
});
test("allows confirmation to be withdrawn",()=>{
 const preview=buildMessagePreview("recipient","Body");
 assert.equal(confirmMessagePreview(confirmMessagePreview(preview,true),false).confirmed,false);
});
test("rejects empty and oversized recipient/message values",()=>{
 assert.throws(()=>buildMessagePreview("","Body"),/recipient/);
 assert.throws(()=>buildMessagePreview("x".repeat(161),"Body"),/160 characters/);
 assert.throws(()=>buildMessagePreview("recipient"," "),/Write a message/);
 assert.throws(()=>buildMessagePreview("recipient","x".repeat(1601)),/1,600/);
});
