import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { updateServiceWorkerCache } from "./sw-cache-utils.mjs";

const path=resolve(fileURLToPath(new URL("../sw.js",import.meta.url)));
const check=process.argv.includes("--check");
const source=await readFile(path,"utf8");
const result=updateServiceWorkerCache(source);
if(check){
 if(result.changed){process.stderr.write("Service-worker cache is stale: "+result.currentCacheName+"; expected "+result.cacheName+". Run npm run sw:cache.\n");process.exitCode=1;}
 else process.stdout.write("Service-worker cache matches its precache asset manifest: "+result.cacheName+"\n");
}else if(result.changed){
 await writeFile(path,result.content,"utf8");
 process.stdout.write("Updated service-worker cache name to "+result.cacheName+"\n");
}else process.stdout.write("Service-worker cache is already current: "+result.cacheName+"\n");
