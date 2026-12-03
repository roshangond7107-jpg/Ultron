import test from "node:test";
import assert from "node:assert/strict";
import { buildCallHandoff, buildSmsHandoff, normalizeHandoffNumber } from "../src/ui/communication-handoff.js";

test("normalizes international phone numbers",()=>{
 assert.equal(normalizeHandoffNumber("+91 98765-43210"),"+919876543210");
 assert.equal(normalizeHandoffNumber("+1 (202) 555-0123"),"+12025550123");
});

test("rejects invalid or ambiguous phone numbers",()=>{
 for(const value of ["","9876543210","+01234567","+123","++919876543210","+9198765abc210"])assert.throws(()=>normalizeHandoffNumber(value));
});

test("builds call handoff preview without initiating a call",()=>{
 const result=buildCallHandoff("+919876543210");
 assert.equal(result.href,"tel:+919876543210");
 assert.equal(result.confirmationRequired,true);
 assert.equal(result.kind,"call");
});

test("builds an encoded SMS handoff and validates message length",()=>{
 const result=buildSmsHandoff("+919876543210","Hello\nPlease call me.");
 assert.equal(result.href,"sms:+919876543210?body=Hello%0APlease%20call%20me.");
 assert.equal(result.confirmationRequired,true);
 assert.throws(()=>buildSmsHandoff("+919876543210"," "),/Write a message/);
 assert.throws(()=>buildSmsHandoff("+919876543210","x".repeat(1601)),/1,600 characters/);
});
