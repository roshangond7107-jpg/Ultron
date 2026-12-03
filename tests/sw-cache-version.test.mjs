import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { computeServiceWorkerCacheName, extractPrecacheAssets, updateServiceWorkerCache } from "../scripts/sw-cache-utils.mjs";

test("extracts a unique list of local precache assets",()=>{
 const assets=extractPrecacheAssets("c.addAll(['./','index.html','src/app.js'])");
 assert.deepEqual(assets,["./","index.html","src/app.js"]);
});
test("rejects duplicate, external and malformed precache paths",()=>{
 assert.throws(()=>extractPrecacheAssets("c.addAll(['index.html','index.html'])"),/duplicate/);
 assert.throws(()=>extractPrecacheAssets("c.addAll(['https://example.com/app.js'])"),/Invalid local/);
 assert.throws(()=>extractPrecacheAssets("c.addAll([assetPath])"),/plain single-quoted/);
});
test("computes a deterministic cache name from the precache asset set",()=>{
 const first=computeServiceWorkerCacheName("c.addAll(['index.html','app.js'])");
 const reordered=computeServiceWorkerCacheName("c.addAll(['app.js','index.html'])");
 assert.equal(first,reordered);assert.match(first,/^oracle-[a-f0-9]{12}$/);
});
test("updates the service-worker cache constant when assets change",()=>{
 const source="const C = 'oracle-v1';\nself.addEventListener('install', e => c.addAll(['index.html','app.js']));";
 const result=updateServiceWorkerCache(source);
 assert.equal(result.changed,true);assert.ok(result.content.includes("const C = '"+result.cacheName+"';"));
});
test("the committed service-worker cache matches its precache manifest",async()=>{
 const source=await readFile(new URL("../sw.js",import.meta.url),"utf8"),result=updateServiceWorkerCache(source);
 assert.equal(result.changed,false,"run npm run sw:cache after changing precache assets");
});
