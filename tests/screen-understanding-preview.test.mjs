import test from "node:test";
import assert from "node:assert/strict";
import { MAX_SCREEN_PREVIEW_BYTES, validateScreenPreviewConsent, validateScreenPreviewFile } from "../src/ui/screen-understanding-preview.js";

test("accepts a user-selected PNG, JPEG or WebP under the size limit",()=>{
 for(const type of ["image/png","image/jpeg","image/webp"]){
  const result=validateScreenPreviewFile({name:"screen.png",type,size:1024});
  assert.equal(result.type,type);
 }
});

test("rejects missing, unsupported, empty and oversized files",()=>{
 assert.throws(()=>validateScreenPreviewFile(null),/Choose a screenshot/);
 assert.throws(()=>validateScreenPreviewFile({type:"image/svg+xml",size:100}),/PNG, JPEG or WebP/);
 assert.throws(()=>validateScreenPreviewFile({type:"image/png",size:0}),/empty/);
 assert.throws(()=>validateScreenPreviewFile({type:"image/png",size:MAX_SCREEN_PREVIEW_BYTES+1}),/10 MB/);
});

test("requires explicit opt-in and reports that preview does not upload or analyze",()=>{
 const file={name:"chosen.png",type:"image/png",size:2048};
 assert.throws(()=>validateScreenPreviewConsent(file,false),/Explicitly opt in/);
 const result=validateScreenPreviewConsent(file,true);
 assert.equal(result.consented,true);
 assert.equal(result.mode,"local-preview-only");
 assert.equal(result.analysisPerformed,false);
 assert.equal(result.uploaded,false);
});
