import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { computeServiceWorkerCacheName, extractPrecacheAssets, updateServiceWorkerCache } from "../scripts/sw-cache-utils.mjs";

test("extracts a unique list of local precache assets",()=>{
 const assets=extractPrecacheAssets("c.addAll(['./','index.html','src/app.js'])");
 assert.deepEqual(assets,["./","index.html","src/app.js"]);
});
test("rejects duplicate, external, traversal and malformed precache paths",()=>{
 assert.throws(()=>extractPrecacheAssets("c.addAll(['index.html','index.html'])"),/duplicate/);
 assert.throws(()=>extractPrecacheAssets("c.addAll(['https://example.com/app.js'])"),/Invalid local/);
 assert.throws(()=>extractPrecacheAssets("c.addAll(['src/../../secret'])"),/Invalid local/);
 assert.throws(()=>extractPrecacheAssets("c.addAll([assetPath])"),/plain single-quoted/);
});
test("computes a deterministic content-aware cache name",()=>{
 const source="c.addAll(['index.html','app.js'])";
 const first=computeServiceWorkerCacheName(source,{"index.html":"one","app.js":"two"});
 const reordered=computeServiceWorkerCacheName("c.addAll(['app.js','index.html'])",{"index.html":"one","app.js":"two"});
 const changed=computeServiceWorkerCacheName(source,{"index.html":"changed","app.js":"two"});
 assert.equal(first,reordered);
 assert.notEqual(first,changed);
 assert.match(first,/^oracle-[a-f0-9]{12}$/);
});
test("normalizes text line endings across operating systems and preserves binary assets",()=>{
 const source="c.addAll(['app.js','icon.png'])";
 const windows=computeServiceWorkerCacheName(source,{"app.js":Buffer.from("first\r\nsecond\r"),"icon.png":Buffer.from([13,10,0])});
 const unix=computeServiceWorkerCacheName(source,{"app.js":Buffer.from("first\nsecond\n"),"icon.png":Buffer.from([13,10,0])});
 const changedBinary=computeServiceWorkerCacheName(source,{"app.js":Buffer.from("first\nsecond\n"),"icon.png":Buffer.from([10,13,0])});
 assert.equal(windows,unix,"text assets must have one cache fingerprint on Windows and Linux");
 assert.notEqual(unix,changedBinary,"binary asset bytes must remain part of the fingerprint");
 const rootWindows=computeServiceWorkerCacheName("c.addAll(['./'])",{"./":Buffer.from("<main>ok</main>\r\n")});
 const rootUnix=computeServiceWorkerCacheName("c.addAll(['./'])",{"./":Buffer.from("<main>ok</main>\n")});
 assert.equal(rootWindows,rootUnix,"the root precache alias must normalize like index.html");
});
test("updates the service-worker cache constant when assets change",()=>{
 const source="const C = 'oracle-v1';\nself.addEventListener('install', e => c.addAll(['index.html','app.js']));";
 const result=updateServiceWorkerCache(source,{assetContents:{"index.html":"a","app.js":"b"}});
 assert.equal(result.changed,true);
 assert.ok(result.content.includes("const C = '"+result.cacheName+"';"));
});
test("the committed service-worker cache matches actual precache file contents",async()=>{
 const source=await readFile(new URL("../sw.js",import.meta.url),"utf8"),assetContents={};
 for(const asset of extractPrecacheAssets(source)){
  const relativePath=asset==="."||asset==="./"?"index.html":asset.replace(/^\.\//,"");
  assetContents[asset]=await readFile(new URL("../"+relativePath,import.meta.url));
 }
 const result=updateServiceWorkerCache(source,{assetContents});
 assert.equal(result.changed,false,"run npm run sw:cache after editing any precached file; expected "+result.cacheName);
});
test("precaches core modules required by the runtime",async()=>{
 const source=await readFile(new URL("../sw.js",import.meta.url),"utf8");
 const assets=extractPrecacheAssets(source);
 assert.ok(assets.includes("src/core/language-detection.js"),"language detection must be available offline");
 assert.ok(assets.includes("src/core/mode-manager.js"),"core mode manager must be available offline");
 assert.ok(assets.includes("src/study/docx-reader.js"),"DOCX reader must be available offline");
 assert.ok(assets.includes("src/study/pptx-reader.js"),"PPTX reader must be available offline");
 assert.ok(assets.includes("src/study/office-xml.js"),"Office XML parser must be available offline");
 assert.ok(assets.includes("vendor/jszip/jszip.min.js"),"local JSZip runtime must be available offline");
 assert.ok(assets.includes("vendor/jszip/LICENSE.markdown"),"local JSZip license must be included");
 assert.ok(assets.includes("src/study/docx-reader.js"),"DOCX reader must be available offline");
 assert.ok(assets.includes("src/study/pptx-reader.js"),"PPTX reader must be available offline");
 assert.ok(assets.includes("src/study/office-xml.js"),"Office XML parser must be available offline");
 assert.ok(assets.includes("vendor/jszip/jszip.min.js"),"local JSZip runtime must be available offline");
 assert.ok(assets.includes("vendor/jszip/LICENSE.markdown"),"local JSZip license must be included");
});
test("precaches every first-party JavaScript module so offline startup imports cannot fail",async()=>{
 const source=await readFile(new URL("../sw.js",import.meta.url),"utf8");
 const assets=extractPrecacheAssets(source);
 const { readdir } = await import("node:fs/promises");
 async function walk(dir){
  const entries=await readdir(new URL("../"+dir+"/",import.meta.url),{withFileTypes:true});
  const found=[];
  for(const entry of entries){const path=dir+"/"+entry.name;if(entry.isDirectory())found.push(...await walk(path));else if(entry.isFile()&&entry.name.endsWith(".js"))found.push(path);}
  return found;
 }
 const modules=await walk("src");
 for(const modulePath of modules) assert.ok(assets.includes(modulePath),`missing offline module: ${modulePath}`);
});
test("service worker removes obsolete app caches and never serves stale assets from them",async()=>{
 const source=await readFile(new URL("../sw.js",import.meta.url),"utf8");
 assert.match(source,/name !== C && name !== PDFJS_CACHE && name !== 'oracle-settings'/);
 assert.match(source,/localhost app server is a local runtime/i);
 assert.match(source,/const cache = await caches.open\(C\)/);
 assert.doesNotMatch(source,/caches\.match\(e\.request\)/);
});
test("hosted offline mode is cache-only while loopback development may use its local server",async()=>{
 const source=await readFile(new URL("../sw.js",import.meta.url),"utf8");
 assert.match(source,/const IS_LOCAL_SERVER = \['localhost', '127\.0\.0\.1', '\[::1\]'\]/);
 const offlineBranch=source.split("if (!online) {")[1].split("\n    }")[0];
 const localFetch=offlineBranch.indexOf("if (IS_LOCAL_SERVER)");
 const localGuard=offlineBranch.match(/if \(IS_LOCAL_SERVER\) \{([\s\S]*?)\n      \}/);
 const cacheFallback=offlineBranch.indexOf("await caches.open(C)");
 assert.ok(localFetch>=0,"only loopback hosts should attempt a same-origin network request");
 assert.ok(localGuard,"the local fetch must be enclosed by the loopback guard");
 assert.match(localGuard[1],/await fetch\(e\.request\)/);
 assert.ok(cacheFallback>localFetch,"the cache remains the fallback after the loopback-only fetch");
});
