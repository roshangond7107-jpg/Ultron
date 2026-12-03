import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, relative, isAbsolute } from "node:path";
import { extractPrecacheAssets, updateServiceWorkerCache } from "./sw-cache-utils.mjs";

const root=resolve(fileURLToPath(new URL("../",import.meta.url)));
const path=resolve(root,"sw.js");
const check=process.argv.includes("--check");
const source=await readFile(path,"utf8");
const assetContents={};
for(const asset of extractPrecacheAssets(source)){
 const relativePath=asset==="."||asset==="./"?"index.html":asset.replace(/^\.\//,"");
 const absolute=resolve(root,relativePath),fromRoot=relative(root,absolute);
 if(isAbsolute(fromRoot)||fromRoot===".."||fromRoot.startsWith(".."+(process.platform==="win32"?"\\":" /")))throw new TypeError("Precache path escapes the repository: "+asset);
 assetContents[asset]=await readFile(absolute);
}
const result=updateServiceWorkerCache(source,{assetContents});
if(check){
 if(result.changed){process.stderr.write("Service-worker cache is stale: "+result.currentCacheName+"; expected "+result.cacheName+". Run npm run sw:cache.\n");process.exitCode=1;}
 else process.stdout.write("Service-worker cache matches the precache asset contents: "+result.cacheName+"\n");
}else if(result.changed){
 await writeFile(path,result.content,"utf8");
 process.stdout.write("Updated service-worker cache name to "+result.cacheName+"\n");
}else process.stdout.write("Service-worker cache is already current: "+result.cacheName+"\n");
}
