import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const page=await readFile(new URL("../index.html",import.meta.url),"utf8");
const app=await readFile(new URL("../src/app/main.js",import.meta.url),"utf8");
const match=app.match(/function natural\(c\)\{[\s\S]*?\n\}/);
assert.ok(match,"the real command normalizer should be defined in the app module");
const normalize=vm.runInNewContext("("+match[0]+")");

test("normalizes Hindi study commands to the expected action phrases",()=>{
 assert.equal(normalize("नोट बनाओ NCERT revision"),"note NCERT revision");
 assert.equal(normalize("टास्क जोड़ो Physics numericals"),"add task Physics numericals");
 assert.equal(normalize("मुझे याद दिलाना chapter revise करना"),"remind me chapter revise करना");
 assert.equal(normalize("मदद"),"help");
});
test("normalizes Hinglish aliases and polite English prefixes",()=>{
 assert.equal(normalize("notes dikhao"),"read notes");
 assert.equal(normalize("tasks dikhao"),"my tasks");
 assert.equal(normalize("timer lagao 10 minutes"),"set a timer for 10 minutes");
 assert.equal(normalize("please add task revise biology"),"add task revise biology");
});
test("normalizes common English intent and leaves unknown text unchanged",()=>{
 assert.equal(normalize("what are my tasks"),"my tasks");
 assert.equal(normalize("look up cell respiration"),"search for cell respiration");
 assert.equal(normalize("open study hub"),"open study hub");
 assert.equal(normalize("unrecognized phrase"),"unrecognized phrase");
});
test("handles empty and non-string command input safely",()=>{
 assert.equal(normalize(""),"");
 assert.equal(normalize(null),"");
 assert.equal(normalize(42),"42");
});
