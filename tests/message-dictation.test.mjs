import test from "node:test";
import assert from "node:assert/strict";
import { appendDictatedText } from "../src/ui/message-dictation.js";

test("appends final dictated text without replacing the existing draft",()=>{
 assert.equal(appendDictatedText("Hello","world"),"Hello\nworld");
 assert.equal(appendDictatedText("","  New sentence  "),"New sentence");
});
test("rejects empty/non-text transcripts and invalid limits",()=>{
 assert.throws(()=>appendDictatedText("Draft","  "),/No final speech text/);
 assert.throws(()=>appendDictatedText("Draft",42),/must be text/);
 assert.throws(()=>appendDictatedText("Draft","more",0),/between 1 and 10,000/);
});
test("does not silently truncate a draft at the character limit",()=>{
 assert.throws(()=>appendDictatedText("x".repeat(9999),"more"),/draft is full/);
 assert.equal(appendDictatedText("x".repeat(9998),"y"),"x".repeat(9998)+"\ny");
});
