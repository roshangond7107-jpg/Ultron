import test from "node:test";
import assert from "node:assert/strict";
import { buildFormFillPreview } from "../src/ui/form-fill-preview.js";

test("maps exact field labels to values without changing the input",()=>{
 const labels="Full name\nEmail\nClass";
 const values='{"Full name":"A Student","Email":"student@example.test","Class":"12"}';
 const preview=buildFormFillPreview(labels,values);
 assert.equal(preview.mode,"preview-only");
 assert.equal(preview.matchedCount,3);
 assert.equal(preview.fields[0].value,"A Student");
 assert.deepEqual(preview.missingFields,[]);
});

test("matches labels case-insensitively and reports missing and extra values",()=>{
 const preview=buildFormFillPreview("Email\nPhone\nCity",'{"email":"x@example.test","City":"Kota","Extra":"unused"}');
 assert.equal(preview.fields[0].matched,true);
 assert.deepEqual(preview.missingFields,["Phone"]);
 assert.deepEqual(preview.unmatchedValues.map(item=>item.key),["Extra"]);
});

test("rejects credential and payment fields",()=>{
 for(const label of ["Password","One-time code","CVV","Credit card number","SSN","PIN"]){
  assert.throws(()=>buildFormFillPreview(label,'{"x":"y"}'),/not supported/);
 }
 assert.throws(()=>buildFormFillPreview("Name",'{"Password":"secret"}'),/not supported/);
});

test("rejects duplicate, oversized and malformed field/value input",()=>{
 assert.throws(()=>buildFormFillPreview("Name\n name ",'{"Name":"A"}'),/Duplicate/);
 assert.throws(()=>buildFormFillPreview("",'{}'),/at least one/);
 assert.throws(()=>buildFormFillPreview("Name","not json"),/valid JSON/);
 assert.throws(()=>buildFormFillPreview("Name",'{"Name":{"nested":true}}'),/flat JSON object|finite number/);
 assert.throws(()=>buildFormFillPreview("Name\nEmail",'{"Name":"A","Email":"B"}',{maxFields:1}),/limited to/);
});

test("does not execute or submit anything and returns plain preview records",()=>{
 const preview=buildFormFillPreview("Name",'{"Name":"Example"}');
 assert.equal(preview.fields[0].value,"Example");
 assert.equal(preview.fields[0].sourceKey,"Name");
 assert.equal(preview.mode,"preview-only");
});
