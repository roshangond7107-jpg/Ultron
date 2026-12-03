import { createHash } from "node:crypto";

export function extractPrecacheAssets(source){
 const match=String(source??"").match(/c\.addAll\(\s*\[([\s\S]*?)\]\s*\)/);
 if(!match)throw new TypeError("Could not find the service-worker precache array.");
 const raw=match[1],assets=[...raw.matchAll(/'([^']*)'/g)].map(item=>item[1]);
 const residue=raw.replace(/'[^']*'/g,"").replace(/[\s,]/g,"");
 if(residue)throw new TypeError("Precache entries must be plain single-quoted asset paths.");
 if(!assets.length)throw new TypeError("The service-worker precache list cannot be empty.");
 if(new Set(assets).size!==assets.length)throw new TypeError("The service-worker precache list contains duplicate paths.");
 for(const asset of assets){
  if(!asset||asset.startsWith("/")||asset.startsWith("../")||/^(?:https?:)?\/\//i.test(asset)||asset.includes("\\")||asset.includes("?")||asset.includes("#"))throw new TypeError("Invalid local precache path: "+asset);
 }
 return assets;
}
export function computeServiceWorkerCacheName(source){
 const assets=extractPrecacheAssets(source).slice().sort();
 const digest=createHash("sha256").update(JSON.stringify(assets)).digest("hex").slice(0,12);
 return"oracle-"+digest;
}
export function updateServiceWorkerCache(source){
 const content=String(source??""),match=content.match(/const\s+C\s*=\s*(['"])([^'"]+)\1\s*;/);
 if(!match)throw new TypeError("Could not find the service-worker cache constant.");
 const cacheName=computeServiceWorkerCacheName(content);
 return{content:content.replace(match[0],"const C = '"+cacheName+"';"),cacheName,changed:match[2]!==cacheName,currentCacheName:match[2]};
}
