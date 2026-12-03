import test from "node:test";
import assert from "node:assert/strict";
import { buildCallHandoff, buildSmsHandoff } from "../src/ui/communication-handoff.js";

test("builds a normalized call handoff URI",()=>{
 assert.deepEqual(buildCallHandoff("+91 (98765) 43210"),{kind:"call",phoneNumber:"+919876543210",uri:"tel:+919876543210"});
});
test("builds an encoded SMS composer handoff",()=>{
 const handoff=buildSmsHandoff("+91 98765 43210","Hello ORACLE & team!");
 assert.equal(handoff.phoneNumber,"+919876543210");
 assert.equal(handoff.uri,"sms:+919876543210?body=Hello%20ORACLE%20%26%20team!");
 assert.equal(handoff.message,"Hello ORACLE & team!");
});
test("rejects invalid numbers, empty SMS and oversized previews",()=>{
 assert.throws(()=>buildCallHandoff(""),/Enter a phone number/);
 assert.throws(()=>buildCallHandoff("123456"),/7 to 15 digits/);
 assert.throws(()=>buildCallHandoff("1234567;alert(1)"),/digits/);
 assert.throws(()=>buildSmsHandoff("9876543210"," "),/Write an SMS/);
 assert.throws(()=>buildSmsHandoff("9876543210","x".repeat(1601)),/1,600/);
});
